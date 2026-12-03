import { adminClient, inferAdditionalFields } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"
import type { auth } from "./auth"
import { ac, admin, operator, user } from "./permissions"

// সার্ভারের additionalFields (phone) এবং admin রোল (user / operator / admin) সহ ক্লায়েন্ট অথ তৈরি করা হলো
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
  plugins: [
    inferAdditionalFields<typeof auth>(),
    adminClient({
      ac,
      roles: {
        user,
        operator,
        admin,
      },
    }),
  ],
})

// অ্যাডমিন প্রমোশনের জন্য authClient.admin.setRole({ userId, role }) সরাসরি ব্যবহার করা যাবে
export const { signIn, signUp, signOut, useSession } = authClient
