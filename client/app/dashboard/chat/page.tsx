import { ChatBotClient } from "@/components/dashboard/ChatBotClient"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { requireDashboardUser } from "@/lib/dashboard-auth"
import { MessageSquare } from "lucide-react"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "AI Chat Assistant | RailSheba",
  description:
    "Ask questions about train routes, schedules, fares, and bookings.",
}

// ড্যাশবোর্ডের ভেতরে AI চ্যাটবট পৃষ্ঠা (/dashboard/chat)
export default async function DashboardChatPage() {
  // কেবল UI নমুনা প্রশ্ন দেখানোর জন্য সেশন থেকে ইউজার রোল নেওয়া হচ্ছে; আসল অনুমতি সার্ভারেই যাচাই হয়
  const user = await requireDashboardUser()

  return (
    <div className="space-y-6">
      {/* পোর্টাল হেডার: চ্যাটবট পৃষ্ঠার শিরোনাম ও সংক্ষিপ্ত বিবরণ */}
      <PortalHeader
        title="AI Chat Assistant"
        description="Query train policies, your booking confirmations, or authorized payment transactions in natural language."
        badgeText="smart assistant"
        badgeClassName="border-emerald-200 bg-emerald-50 text-emerald-800"
        icon={MessageSquare}
      />

      {/* ক্লায়েন্ট-সাইড চ্যাট ইন্টারফেস */}
      <ChatBotClient userRole={user.role} />
    </div>
  )
}
