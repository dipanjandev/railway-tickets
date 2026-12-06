import {
  extractPaymentStatusQuery,
  PaymentStatusView,
  type RawSearchParams,
} from "@/components/payment/PaymentStatusView"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Payment Cancelled | RailSheba",
  description: "Your RailSheba railway ticket checkout was cancelled.",
}

interface PaymentCancelPageProps {
  searchParams: Promise<RawSearchParams>
}

// পেমেন্ট ক্যানসেল করলে ইউজারকে দেখানোর পেজ (/payment/cancel)
export default async function PaymentCancelPage({
  searchParams,
}: Readonly<PaymentCancelPageProps>) {
  const query = extractPaymentStatusQuery(await searchParams)
  return <PaymentStatusView status="cancel" query={query} />
}
