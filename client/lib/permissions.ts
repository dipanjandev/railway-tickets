import { createAccessControl } from "better-auth/plugins/access"
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access"

// সিস্টেমে সমর্থিত ৩টি রোল: রেজিস্ট্রেশনে ডিফল্ট "user", পরে অ্যাডমিন "operator" বা "admin"-এ প্রমোশন দিতে পারবেন
export type UserRole = "user" | "operator" | "admin"

// Better Auth-এর default user/session কন্ট্রোলের সাথে রেলওয়ের কাস্টম পারমিশন যুক্ত করা হলো
export const statements = {
  ...defaultStatements,
  ticket: ["book", "cancel-own", "verify"],
  schedule: ["view", "update-status", "manage"],
  train: ["view", "create", "update", "delete"],
  masterData: ["manage"],
} as const

export const ac = createAccessControl(statements)

// সাধারণ যাত্রী (Default Role): টিকিট বুক, নিজের টিকিট ক্যানসেল ও শিডিউল দেখতে পারবেন
export const user = ac.newRole({
  ticket: ["book", "cancel-own"],
  schedule: ["view"],
  train: ["view"],
})

// অপারেটর (TTE / Station Staff): টিকিট ভেরিফাই, শিডিউল আপডেট এবং ট্রেনের পূর্ণ CRUD করতে পারবেন
export const operator = ac.newRole({
  ticket: ["verify"],
  schedule: ["view", "update-status"],
  train: ["view", "create", "update", "delete"],
})

// অ্যাডমিন: সিস্টেমের সব ক্ষমতা সহ ট্রেনের পূর্ণ CRUD এবং ইউজার রোল প্রমোশন করতে পারবেন
export const admin = ac.newRole({
  ...adminAc.statements,
  ticket: ["book", "cancel-own", "verify"],
  schedule: ["view", "update-status", "manage"],
  train: ["view", "create", "update", "delete"],
  masterData: ["manage"],
})
