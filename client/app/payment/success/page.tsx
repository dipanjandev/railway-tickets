import {
  extractPaymentStatusQuery,
  PaymentStatusView,
  type RawSearchParams,
} from "@/components/payment/PaymentStatusView"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Payment Successful | RailSheba",
  description: "Your RailSheba railway ticket payment was completed.",
}

interface PaymentSuccessPageProps {
  searchParams: Promise<RawSearchParams>
}

// সফল পেমেন্ট শেষে ইউজারকে দেখানোর পেজ (/payment/success)
export default async function PaymentSuccessPage({
  searchParams,
}: Readonly<PaymentSuccessPageProps>) {
  const query = extractPaymentStatusQuery(await searchParams)
  return <PaymentStatusView status="success" query={query} />
}
