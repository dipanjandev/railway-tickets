import { betterAuth } from "better-auth"
import { MongoClient } from "mongodb"
import { mongodbAdapter } from "@better-auth/mongo-adapter"

const client = new MongoClient(process.env.BETTERAUTH_DB_URI as string)
const db = client.db("railwayDB")

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  //   ইমেইল এবং পাসওয়ার্ড এনেবল করা হল...
  emailAndPassword: {
    enabled: true,
  },
})
