import {
  extractPaymentStatusQuery,
  PaymentStatusView,
  type RawSearchParams,
} from "@/components/payment/PaymentStatusView"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Payment Failed | RailSheba",
  description: "Your RailSheba railway ticket payment could not be completed.",
}

interface PaymentFailPageProps {
  searchParams: Promise<RawSearchParams>
}

// পেমেন্ট ব্যর্থ হলে ইউজারকে দেখানোর পেজ (/payment/fail)
export default async function PaymentFailPage({
  searchParams,
}: Readonly<PaymentFailPageProps>) {
  const query = extractPaymentStatusQuery(await searchParams)
  return <PaymentStatusView status="fail" query={query} />
}
