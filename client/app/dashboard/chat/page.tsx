import { ChatBotClient } from "@/components/dashboard/ChatBotClient"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { MessageSquare } from "lucide-react"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "AI Chat Assistant | RailSheba",
  description:
    "Ask questions about train routes, schedules, fares, and bookings.",
}

// ড্যাশবোর্ডের ভেতরে AI চ্যাটবট পৃষ্ঠা (/dashboard/chat)
export default function DashboardChatPage() {
  return (
    <div className="space-y-6">
      {/* পোর্টাল হেডার: চ্যাটবট পৃষ্ঠার শিরোনাম ও সংক্ষিপ্ত বিবরণ */}
      <PortalHeader
        title="AI Chat Assistant"
        description="Query train routes, seat availability, fares, or ticket policies in natural language."
        badgeText="beta ui"
        badgeClassName="border-emerald-200 bg-emerald-50 text-emerald-800"
        icon={MessageSquare}
      />

      {/* ক্লায়েন্ট-সাইড চ্যাট ইন্টারফেস */}
      <ChatBotClient />
    </div>
  )
}
