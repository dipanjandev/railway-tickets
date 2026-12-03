import { ObjectId, type Filter, type WithId } from "mongodb";
import {
  userCollection,
  type IUser,
  type PublicUserDTO,
  type UserRole,
} from "./user.model.ts";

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
const updateUserRole = async (
  userId: string,
  role: UserRole
): Promise<PublicUserDTO | null> => {
  if (!ObjectId.isValid(userId)) {
    return null;
  }

  const updated = await userCollection.findOneAndUpdate(
    { _id: new ObjectId(userId) },
    {
      $set: {
        role,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
      projection: USER_PUBLIC_PROJECTION,
    }
  );

  return updated ? toPublicUser(updated) : null;
};

export default {
  loadAllUsers,
  updateUserRole,
};
