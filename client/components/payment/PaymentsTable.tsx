"use client"

import { PaymentStatusBadge } from "@/components/payment/PaymentStatusBadge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { AdminPaymentRecord } from "@/types/payment"
import { AlertCircle, CreditCard, RefreshCw } from "lucide-react"

interface PaymentsTableProps {
  payments: readonly AdminPaymentRecord[]
  isLoading: boolean
  errorMessage: string | null
  onRetry: () => void
  emptyMessage?: string
}

// টাকা বাংলা/আন্তর্জাতিক কমা ফরম্যাটে দেখানোর হেল্পার
function formatBdtAmount(amount: number): string {
  return `৳${amount.toLocaleString("en-US")}`
}

// ISO তারিখ ও সময় পাঠযোগ্য ফরম্যাটে দেখানোর হেল্পার
function formatPaymentDateTime(isoDate?: string): string {
  if (!isoDate) {
    return "—"
  }
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return "—"
  }
  return parsed.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

// অ্যাডমিন এবং ইউজার পোর্টালে পেমেন্ট তালিকা দেখানোর রিইউজেবল shadcn টেবিল কম্পোনেন্ট
export function PaymentsTable({
  payments,
  isLoading,
  errorMessage,
  onRetry,
  emptyMessage = "No payment transactions recorded yet.",
}: PaymentsTableProps) {
  // ১. লোডিং অবস্থায় স্কেলেটন সারি দেখানো হচ্ছে
  if (isLoading) {
    return (
      <div className="space-y-3 p-6">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4">
            <Skeleton className="h-10 w-36 rounded-lg" />
            <Skeleton className="h-10 flex-1 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        ))}
      </div>
    )
  }

  // ২. এরর হলে পরিষ্কার মেসেজ ও পুনরায় চেষ্টা করার বাটন দেখানো হচ্ছে
  if (errorMessage) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <AlertCircle aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Failed to load payment records
          </p>
          <p className="mt-1 text-xs text-slate-500">{errorMessage}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="gap-1.5"
        >
          <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Try Again</span>
        </Button>
      </div>
    )
  }

  // ৩. কোনো পেমেন্ট না থাকলে খালি স্টেট দেখানো হচ্ছে
  if (payments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <CreditCard aria-hidden="true" className="h-5 w-5" />
        </span>
        <p className="text-sm font-medium text-slate-700">{emptyMessage}</p>
      </div>
    )
  }

  // ৪. সব পেমেন্ট ডেটা একসাথে টেবিল আকারে রেন্ডার করা হচ্ছে (কোনো পেজিনেশন/লিমিট ছাড়াই)
  return (
    <Table>
      <TableHeader className="bg-slate-50/80">
        <TableRow className="border-slate-200 hover:bg-transparent">
          <TableHead className="px-4 font-semibold text-slate-700">
            Transaction
          </TableHead>
          <TableHead className="font-semibold text-slate-700">
            Passenger
          </TableHead>
          <TableHead className="font-semibold text-slate-700">
            Journey &amp; Booking
          </TableHead>
          <TableHead className="font-semibold text-slate-700">Method</TableHead>
          <TableHead className="text-right font-semibold text-slate-700">
            Amount
          </TableHead>
          <TableHead className="font-semibold text-slate-700">Status</TableHead>
          <TableHead className="px-4 text-right font-semibold text-slate-700">
            Paid / Created
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {payments.map((payment) => (
          <TableRow key={payment.id} className="border-slate-100">
            {/* ট্রানজেকশন ও ব্যাংক রেফারেন্স আইডি */}
            <TableCell className="px-4 py-3.5">
              <div className="font-mono text-xs font-semibold text-slate-900">
                {payment.providerTransactionId}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                {payment.bankTransactionId
                  ? `Bank: ${payment.bankTransactionId}`
                  : payment.providerValidationId
                    ? `Val: ${payment.providerValidationId}`
                    : payment.provider}
              </div>
            </TableCell>

            {/* যাত্রীর নাম ও ইমেইল */}
            <TableCell className="py-3.5">
              <div className="text-sm font-medium text-slate-900">
                {payment.user?.name ?? "Unknown Passenger"}
              </div>
              <div className="text-xs text-slate-500">
                {payment.user?.email ?? payment.userId}
              </div>
            </TableCell>

            {/* ট্রেন, রুট ও বুকিং তথ্য */}
            <TableCell className="py-3.5">
              {payment.booking ? (
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {payment.booking.trainName} (#{payment.booking.trainNumber})
                  </div>
                  <div className="text-xs text-slate-500">
                    {payment.booking.fromStationName} &rarr;{" "}
                    {payment.booking.toStationName} &bull;{" "}
                    {payment.booking.journeyDate}
                    {payment.booking.pnr ? ` • PNR: ${payment.booking.pnr}` : ""}
                  </div>
                </div>
              ) : (
                <div className="font-mono text-xs text-slate-500">
                  Booking: {payment.bookingId}
                </div>
              )}
            </TableCell>

            {/* পেমেন্ট মেথড বা কার্ডের ধরন */}
            <TableCell className="py-3.5">
              <div className="text-xs font-medium text-slate-800">
                {payment.cardType || payment.provider}
              </div>
              <div className="text-[11px] text-slate-500">
                {payment.currency}
              </div>
            </TableCell>

            {/* টাকার পরিমাণ */}
            <TableCell className="py-3.5 text-right font-semibold tabular-nums text-slate-900">
              {formatBdtAmount(payment.amount)}
            </TableCell>

            {/* স্ট্যাটাস ব্যাজ */}
            <TableCell className="py-3.5">
              <PaymentStatusBadge status={payment.status} />
            </TableCell>

            {/* পেমেন্ট সম্পন্ন হওয়া বা তৈরির সময় */}
            <TableCell className="px-4 py-3.5 text-right text-xs text-slate-600">
              {formatPaymentDateTime(payment.paidAt ?? payment.createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
