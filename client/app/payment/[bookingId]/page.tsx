import { PaymentReviewClient } from "@/components/payment/PaymentReviewClient"
import { getServerDashboardUser } from "@/lib/dashboard-auth"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Booking Review & Payment | RailSheba",
  description:
    "Review your saved RailSheba booking details, passenger list, and proceed to payment.",
}

interface PaymentPageProps {
  params: Promise<{ bookingId: string }>
}

// সংরক্ষিত আনপেইড বুকিং রিভিউ ও Pay Now পেজ (/payment/[bookingId])
export default async function PaymentPage({
  params,
}: Readonly<PaymentPageProps>) {
  const { bookingId } = await params
  const currentUser = await getServerDashboardUser()

  // লগইন না থাকলে ইউজারকে লগইন পেজে পাঠানো হবে এবং লগইন শেষে আবার এই পেমেন্ট পেজেই ফিরিয়ে আনা হবে
  if (!currentUser) {
    redirect(
      `/login?callbackUrl=${encodeURIComponent(`/payment/${bookingId}`)}`
    )
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PaymentReviewClient
        bookingId={bookingId}
        currentUserId={currentUser.id}
        currentUserName={currentUser.name}
        currentUserEmail={currentUser.email}
      />
    </main>
  )
}
