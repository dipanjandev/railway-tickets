import { ObjectId, type Filter, type WithId } from "mongodb";
import { withMongoTransaction } from "../../config/db.ts";
import {
  userCollection,
  type IUser,
  type PublicUserDTO,
  type UserRole,
} from "./user.model.ts";

export class UserServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "UserServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface LoadUsersQuery {
  search?: string;
  role?: UserRole;
}

const USER_PUBLIC_PROJECTION = {
  name: 1,
  email: 1,
  emailVerified: 1,
  image: 1,
  phone: 1,
  role: 1,
  createdAt: 1,
  updatedAt: 1,
} as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toPublicUser(doc: WithId<IUser>): PublicUserDTO {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    email: doc.email,
    emailVerified: Boolean(doc.emailVerified),
    image: doc.image ?? null,
    phone: doc.phone ?? null,
    role: doc.role ?? "user",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// সব রেজিস্টার্ড ইউজার (সার্চ ও রোল ফিল্টারসহ) ডেটাবেস থেকে লোড করার সার্ভিস
const loadAllUsers = async (
  query: LoadUsersQuery = {}
): Promise<PublicUserDTO[]> => {
  const conditions: Filter<IUser>[] = [];

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    conditions.push({
      $or: [{ name: pattern }, { email: pattern }, { phone: pattern }],
    });
  }

  if (query.role === "user") {
    conditions.push({
      $or: [{ role: "user" }, { role: { $exists: false } }],
    });
  } else if (query.role) {
    conditions.push({ role: query.role });
  }

  const filter: Filter<IUser> =
    conditions.length === 0
      ? {}
      : conditions.length === 1
        ? conditions[0]
        : { $and: conditions };

  const docs = await userCollection
    .find(filter, { projection: USER_PUBLIC_PROJECTION })
    .sort({ createdAt: -1 })
    .toArray();

  return docs.map(toPublicUser);
};

// অ্যাডমিন প্যানেল থেকে নির্দিষ্ট ইউজারের রোল ("user" | "operator" | "admin") আপডেট করার সার্ভিস
// নিজের অ্যাডমিন রোল কমানো বা সিস্টেমের শেষ সক্রিয় অ্যাডমিনকে ডিমোট করা সুরক্ষার জন্য ব্লক করা হয়েছে
const updateUserRole = async (
  userId: string,
  role: UserRole,
  actorUserId?: ObjectId
): Promise<PublicUserDTO | null> => {
  if (!ObjectId.isValid(userId)) {
    return null;
  }

  const targetUserId = new ObjectId(userId);

  // ১. কোনো অ্যাডমিন যেন দুর্ঘটনাবশত নিজের অ্যাডমিন রোল নিজে সরিয়ে লকআউট না হন
  if (actorUserId && actorUserId.equals(targetUserId) && role !== "admin") {
    throw new UserServiceError(
      403,
      "SELF_ROLE_CHANGE_FORBIDDEN",
      "Admins cannot demote their own role."
    );
  }

  return withMongoTransaction(async (session) => {
    const sessionOpts = session ? { session } : undefined;
    const targetUser = await userCollection.findOne(
      { _id: targetUserId },
      sessionOpts
    );

    if (!targetUser) {
      return null;
    }

    // ২. বর্তমান অ্যাডমিনকে ডিমোট করতে চাইলে সিস্টেমে অন্তত আরও একজন অ্যাডমিন অবশিষ্ট থাকতে হবে
    const currentRole: UserRole = targetUser.role ?? "user";
    if (currentRole === "admin" && role !== "admin") {
      const remainingAdminCount = await userCollection.countDocuments(
        {
          role: "admin",
          _id: { $ne: targetUserId },
        },
        sessionOpts
      );

      if (remainingAdminCount === 0) {
        throw new UserServiceError(
          409,
          "LAST_ADMIN_PROTECTED",
          "Cannot demote the last remaining admin account."
        );
      }
    }

    const updated = await userCollection.findOneAndUpdate(
      { _id: targetUserId },
      {
        $set: {
          role,
          updatedAt: new Date(),
        },
      },
      {
        returnDocument: "after",
        projection: USER_PUBLIC_PROJECTION,
        ...(session ? { session } : {}),
      }
    );

    return updated ? toPublicUser(updated) : null;
  });
};

export default {
  loadAllUsers,
  updateUserRole,
};
