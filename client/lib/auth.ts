import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { betterAuth } from "better-auth"
import { admin as adminPlugin } from "better-auth/plugins"
import { MongoClient } from "mongodb"
import { ac, admin, operator, user } from "./permissions"

const dbUri = process.env.BETTERAUTH_DB_URI
if (!dbUri) {
  throw new Error("BETTERAUTH_DB_URI environment variable is required.")
}

// Next.js ডেভ মোডে Hot Reload হলে যেন বারবার নতুন MongoClient কানেকশন তৈরি না হয়
const globalForMongo = globalThis as unknown as {
  __railShebaMongoClient?: MongoClient
}

const client = globalForMongo.__railShebaMongoClient ?? new MongoClient(dbUri)
if (process.env.NODE_ENV !== "production") {
  globalForMongo.__railShebaMongoClient = client
}

const db = client.db("railwayDB")

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  // ইমেইল এবং পাসওয়ার্ড দিয়ে লগইন ও রেজিস্ট্রেশন চালু করা হলো
  emailAndPassword: {
    enabled: true,
  },

  // সাইন-আপের সময় যাত্রীর phone নম্বর সংরক্ষণের জন্য কাস্টম ফিল্ড
  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: true,
        input: true,
      },
    },
  },

  // Better Auth Admin Plugin:
  // - নতুন ইউজার রেজিস্ট্রেশন করলে ডিফল্ট role হবে "user"
  // - শুধুমাত্র "admin" রোলধারী ইউজার setRole API দিয়ে কাউকে "operator" বা "admin"-এ প্রমোশন দিতে পারবেন
  plugins: [
    adminPlugin({
      ac,
      roles: {
        user,
        operator,
        admin,
      },
      defaultRole: "user",
      adminRoles: ["admin"],
    }),
  ],
})
