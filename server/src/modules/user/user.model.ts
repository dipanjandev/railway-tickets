import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

// Better Auth অ্যাডমিন প্লাগইনের সাথে সামঞ্জস্যপূর্ণ ৩টি সিস্টেম রোল
export type UserRole = "user" | "operator" | "admin";

export interface IUser {
  _id?: ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  phone?: string;
  role?: UserRole;
  banned?: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUserDTO {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  phone: string | null;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

// Better Auth যে "user" কালেকশনে রেজিস্টার্ড ইউজার রাখে, তার সাথেই সরাসরি যুক্ত করা হলো
export const userCollection = db.collection<IUser>("user");
