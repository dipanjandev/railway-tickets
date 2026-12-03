import { UserRolesManager } from "@/components/admin/UserRolesManager"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { ArrowLeft, UserCog } from "lucide-react"
import Link from "next/link"

// অ্যাডমিন প্যানেল থেকে সব ইউজার দেখা ও রোল ("user" | "operator" | "admin") সেট করার পৃষ্ঠা
// TODO: পরবর্তীতে প্রোডাকশন সিকিউরিটি চালু করলে এই রুট শুধুমাত্র admin রোলের জন্য সীমাবদ্ধ করা হবে
export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <PortalHeader
        title="User & Operator Roles"
        description="Inspect registered accounts and assign user, operator, or admin permissions."
        badgeText="admin"
        badgeClassName="border-emerald-800 bg-emerald-800 text-white"
        icon={UserCog}
        action={
          <Link
            href="/dashboard/admin"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Back to Admin</span>
          </Link>
        }
      />

      <UserRolesManager />
    </div>
  )
}
