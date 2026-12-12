import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../config/db.ts";
import { userCollection, type UserRole } from "../modules/user/user.model.ts";

interface BetterAuthSessionDoc {
  _id?: ObjectId;
  token: string;
  userId: ObjectId | string;
  expiresAt: Date;
}

const sessionCollection = db.collection<BetterAuthSessionDoc>("session");

export interface AuthenticatedActor {
  userId: ObjectId;
  name: string;
  email: string;
  role: UserRole;
}

export class AuthError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

// কুকি হেডার থেকে Better Auth-এর মূল সেশন টোকেন অংশটি বের করা হচ্ছে
function parseBetterAuthCookieToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    const rawValue = pair.slice(eqIndex + 1).trim();

    if (
      key === "better-auth.session_token" ||
      key === "__Secure-better-auth.session_token"
    ) {
      const decoded = decodeURIComponent(rawValue);
      // Better Auth সেশন কুকির ফরম্যাট হলো `<token>.<signature>` — ডেটাবেসে মূল token অংশটি সংরক্ষিত থাকে
      const dotIndex = decoded.indexOf(".");
      const token = dotIndex !== -1 ? decoded.slice(0, dotIndex) : decoded;
      return token.trim() || null;
    }
  }

  return null;
}

/**
 * শুধুমাত্র যাচাইকৃত Better Auth সেশন কুকি থেকে প্রমাণিত ইউজার বের করে।
 * নিরাপত্তার কারণে x-user-id / x-operator-id হেডার পুরোপুরি উপেক্ষা করা হয় এবং
 * সবসময় ডেটাবেজ থেকে ইউজারের সর্বশেষ রোল ও স্ট্যাটাস পড়া হয় (Zero Client Trust)।
 */
export async function resolveActorFromHeaders(
  cookieHeader: string | undefined
): Promise<AuthenticatedActor> {
  const sessionToken = parseBetterAuthCookieToken(cookieHeader);
  if (!sessionToken) {
    throw new AuthError(
      401,
      "UNAUTHORIZED",
      "Authentication required to perform this operation."
    );
  }

  const activeSession = await sessionCollection.findOne({
    token: sessionToken,
    expiresAt: { $gt: new Date() },
  });

  if (!activeSession) {
    throw new AuthError(
      401,
      "UNAUTHORIZED",
      "Your session has expired or is invalid. Please sign in again."
    );
  }

  const rawSessionUserId = String(activeSession.userId);
  if (!ObjectId.isValid(rawSessionUserId)) {
    throw new AuthError(
      401,
      "UNAUTHORIZED",
      "Authenticated session does not reference a valid user."
    );
  }

  const resolvedUserObjectId = new ObjectId(rawSessionUserId);

  const user = await userCollection.findOne({ _id: resolvedUserObjectId });
  if (!user) {
    throw new AuthError(
      401,
      "UNAUTHORIZED",
      "Authenticated user account was not found."
    );
  }

  if (user.banned) {
    throw new AuthError(
      403,
      "FORBIDDEN",
      "This account is restricted from accessing protected resources."
    );
  }

  return {
    userId: resolvedUserObjectId,
    name: user.name,
    email: user.email,
    role: user.role ?? "user",
  };
}

/**
 * নির্দিষ্ট অনুমোদিত রোলগুলোর একটি ছাড়া অন্য কোনো ইউজার যেন রাউট অ্যাক্সেস না পায়,
 * তার জন্য Express রোল-গার্ড মিডলওয়্যার তৈরি করে (Zero Client Trust)।
 */
export function requireRole(allowedRoles: readonly UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = await resolveActorFromHeaders(req.headers.cookie);

      if (!allowedRoles.includes(actor.role)) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to access this resource.",
          },
        });
        return;
      }

      // কন্ট্রোলার যেন পুনরায় ডাটাবেজ কুয়েরি না করে প্রমাণিত ইউজার পায় সেজন্য res.locals-এ actor সংরক্ষণ করা হলো
      res.locals.actor = actor;
      next();
    } catch (error: unknown) {
      if (error instanceof AuthError) {
        res.status(error.statusCode).json({
          success: false,
          error: {
            code: error.code,
            message: error.message,
          },
        });
        return;
      }

      console.error("Authorization middleware failure:", error);
      res.status(500).json({
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to verify authentication session.",
        },
      });
    }
  };
}
