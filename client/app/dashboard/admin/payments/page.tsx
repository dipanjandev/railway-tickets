import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { ArrowLeft, CreditCard } from "lucide-react"
import Link from "next/link"

// অ্যাডমিন প্যানেল থেকে সমস্ত পেমেন্ট ও ট্রানজেকশন অডিট দেখার পৃষ্ঠা (/dashboard/admin/payments)
// রোল সুরক্ষা প্যারেন্ট AdminPortalLayout (requireDashboardRole("admin")) থেকে নিশ্চিত করা হয়
export default function AdminPaymentsPage() {
  // TODO: পরবর্তীতে ব্যাকএন্ড GET /api/v1/payments API সুরক্ষিত ও আপডেট করার পর এখান থেকে পেমেন্ট তালিকা ফেচ ও রেন্ডার করতে হবে

  return (
    <div className="space-y-6">
      <PortalHeader
        title="Payments Audit"
        description="Inspect SSLCommerz payment transactions, statuses, and booking settlement history."
        badgeText="admin"
        badgeClassName="border-emerald-800 bg-emerald-800 text-white"
        icon={CreditCard}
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

      {/* TODO: API তৈরি হওয়ার পর এখানে পেমেন্ট অডিট তালিকা/কম্পোনেন্ট যুক্ত করা হবে */}
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Payments Audit view will be added here once the secured payments API is connected.
      </section>
    </div>
  )
}
