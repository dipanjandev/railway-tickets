"use client"

import { StatCard } from "@/components/dashboard/StatCard"
import { PaymentsTable } from "@/components/payment/PaymentsTable"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/components/ui/toast"
import { apiFetch } from "@/lib/api-client"
import type { AdminPaymentRecord } from "@/types/payment"
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ReceiptText,
  RefreshCw,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"

// অ্যাডমিন প্যানেলে ব্যাকএন্ড থেকে সব পেমেন্ট ডেটা লোড করে স্ট্যাটস ও টেবিল দেখানোর ক্লায়েন্ট কন্টেইনার
export function AdminPaymentsClient() {
  const [payments, setPayments] = useState<AdminPaymentRecord[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)
  const [page, setPage] = useState(1)

  // পেজ লোড ও ম্যানুয়াল রিফ্রেশে GET /api/v1/payments থেকে সব পেমেন্ট আনা হচ্ছে
  useEffect(() => {
    let isMounted = true
    const isManualRefresh = reloadNonce > 0

    apiFetch<
      {
        payments: AdminPaymentRecord[]
        pagination: {
          page: number
          limit: number
          total: number
          totalPages: number
          hasNextPage: boolean
          hasPrevPage: boolean
        }
      }
      // AdminPaymentRecord[]
    >(`/payments?page=${page}&limit=20`)
      .then((data) => {
        console.log("pageination information :", data)
        if (!isMounted) {
          return
        }
        setPayments(data.payments)
        setErrorMessage(null)

        if (isManualRefresh) {
          toast.add({
            title: "Payments refreshed",
            description: `Loaded ${data.payments.length} payment transaction(s).`,
            type: "success",
          })
        }
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return
        }
        const message =
          error instanceof Error
            ? error.message
            : "Could not load payment transactions from server."
        setErrorMessage(message)

        if (isManualRefresh) {
          toast.add({
            title: "Failed to refresh payments",
            description: message,
            type: "error",
          })
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [page, reloadNonce])

  function handleRefresh(): void {
    setIsLoading(true)
    setErrorMessage(null)
    setReloadNonce((prev) => prev + 1)
  }

  // সব পেমেন্টের সংক্ষিপ্ত সারসংক্ষেপ হিসাব
  const summaryStats = useMemo(() => {
    let paidCount = 0
    let failedOrCancelledCount = 0
    let totalPaidRevenue = 0

    for (const item of payments) {
      if (item.status === "PAID") {
        paidCount += 1
        totalPaidRevenue += item.amount
      } else if (item.status === "FAILED" || item.status === "CANCELLED") {
        failedOrCancelledCount += 1
      }
    }

    return {
      totalCount: payments.length,
      paidCount,
      failedOrCancelledCount,
      totalPaidRevenue,
    }
  }, [payments])

  return (
    <div className="space-y-6">
      {/* পেমেন্টের সংক্ষিপ্ত পরিসংখ্যান কার্ড */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Transactions"
          value={summaryStats.totalCount}
          hint="All payment attempts stored in MongoDB"
          icon={ReceiptText}
        />
        <StatCard
          label="Paid Revenue"
          value={`৳${summaryStats.totalPaidRevenue.toLocaleString("en-US")}`}
          hint="Sum of verified PAID transactions"
          icon={Banknote}
        />
        <StatCard
          label="Successful Payments"
          value={summaryStats.paidCount}
          hint="Verified by SSLCommerz gateway"
          icon={CheckCircle2}
        />
        <StatCard
          label="Failed / Cancelled"
          value={summaryStats.failedOrCancelledCount}
          hint="Incomplete or aborted checkouts"
          icon={AlertTriangle}
          iconClassName="text-amber-600"
        />
      </div>

      {/* সমস্ত পেমেন্টের মূল টেবিল কার্ড */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="text-lg font-bold text-slate-900">
              All Payment Transactions
            </CardTitle>
            <CardDescription>
              Showing all recorded SSLCommerz transactions in chronological
              order.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
            className="w-fit border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
          >
            <RefreshCw
              aria-hidden="true"
              className={isLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"}
            />
            <span>Refresh</span>
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          <PaymentsTable
            payments={payments}
            isLoading={isLoading}
            errorMessage={errorMessage}
            onRetry={handleRefresh}
          />
        </CardContent>
      </Card>
    </div>
  )
}
