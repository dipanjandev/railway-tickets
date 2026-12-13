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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"

import { toast } from "@/components/ui/toast"
import { apiFetch } from "@/lib/api-client"
import type {
  AdminPaymentRecord,
  PaginatedPaymentsResponse,
  PaymentPaginationMeta,
} from "@/types/payment"
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ReceiptText,
  RefreshCw,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"

const LIMIT_OPTIONS: readonly number[] = [10, 20, 50, 100]

// অ্যাডমিন প্যানেলে ব্যাকএন্ড থেকে পেজিনেশনসহ পেমেন্ট ডেটা লোড করে স্ট্যাটস ও টেবিল দেখানোর ক্লায়েন্ট কন্টেইনার
export function AdminPaymentsClient() {
  const [payments, setPayments] = useState<AdminPaymentRecord[]>([])
  const [pagination, setPagination] = useState<PaymentPaginationMeta | null>(
    null
  )
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)
  const [page, setPage] = useState<number>(1)
  const [limit, setLimit] = useState<number>(10)

  // console.log("pagination log", pagination)

  // পেজ লোড, পেজ/লিমিট পরিবর্তন ও ম্যানুয়াল রিফ্রেশে GET /api/v1/payments থেকে পেমেন্ট আনা হচ্ছে
  useEffect(() => {
    let isMounted = true
    const isManualRefresh = reloadNonce > 0

    apiFetch<PaginatedPaymentsResponse>(`/payments?page=${page}&limit=${limit}`)
      .then((data) => {
        if (!isMounted) {
          return
        }
        setPayments(data.payments)
        setPagination(data.pagination)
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
  }, [page, limit, reloadNonce])

  function handleRefresh(): void {
    setIsLoading(true)
    setErrorMessage(null)
    setReloadNonce((prev) => prev + 1)
  }

  // প্রতি পেজে দেখানোর সংখ্যা (limit) বদলালে লোডিং স্টেট চালু করে পেজ ১-এ রিসেট করা হচ্ছে
  function handleLimitChange(nextValue: string | null): void {
    if (!nextValue) {
      return
    }
    const parsedLimit = Number(nextValue)
    if (
      !Number.isFinite(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit === limit
    ) {
      return
    }
    setIsLoading(true)
    setErrorMessage(null)
    setLimit(parsedLimit)
    setPage(1)
  }

  function handlePageChange(nextPage: number) {
    const totalPage = pagination?.totalPages ?? 1
    if (
      isLoading ||
      nextPage < 1 ||
      nextPage > totalPage ||
      nextPage === page
    ) {
      return
    }
    setIsLoading(true)
    setErrorMessage(null)
    setPage(nextPage)
  }

  // মোট ট্রানজেকশন (pagination.total) ও বর্তমান পেজের পেমেন্ট সারসংক্ষেপ হিসাব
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
      totalCount: pagination?.total ?? payments.length,
      paidCount,
      failedOrCancelledCount,
      totalPaidRevenue,
    }
  }, [payments, pagination])

  const cardSubtitle = pagination
    ? `Showing page ${pagination.page} of ${Math.max(pagination.totalPages, 1)} (${pagination.total} total transaction${pagination.total === 1 ? "" : "s"}).`
    : "Showing recorded SSLCommerz transactions in chronological order."

  // ব্যাকএন্ডের totalPages সংখ্যা থেকে ১, ২, ৩... পেজ নম্বরের অ্যারে তৈরি করা হচ্ছে
  const totalPages = pagination?.totalPages ?? 0
  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1
  )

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
          label="Paid Revenue (Page)"
          value={`৳${summaryStats.totalPaidRevenue.toLocaleString("en-US")}`}
          hint="Sum of PAID transactions on this page"
          icon={Banknote}
        />
        <StatCard
          label="Successful (Page)"
          value={summaryStats.paidCount}
          hint="Verified PAID items on this page"
          icon={CheckCircle2}
        />
        <StatCard
          label="Failed / Cancelled (Page)"
          value={summaryStats.failedOrCancelledCount}
          hint="Incomplete checkouts on this page"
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
            <CardDescription>{cardSubtitle}</CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* প্রতি পেজে রো সংখ্যা নির্বাচনের ড্রপডাউন */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">
                Rows per page
              </span>
              <Select
                value={String(limit)}
                onValueChange={handleLimitChange}
                disabled={isLoading}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Rows per page"
                  className="w-20 border-slate-200 bg-white text-slate-700"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LIMIT_OPTIONS.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
          </div>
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

      {/* পেজিনেশন এর লজিক */}
      {pagination && pagination.totalPages > 1 ? (
        <Pagination>
          <PaginationContent>
            {/* আগের পেজে যাওয়ার বাটন */}
            <PaginationItem>
              <PaginationPrevious
                href="#"
                aria-disabled={!pagination.hasPrevPage || isLoading}
                tabIndex={!pagination.hasPrevPage || isLoading ? -1 : undefined}
                className={
                  !pagination.hasPrevPage || isLoading
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
                onClick={(e) => {
                  e.preventDefault()
                  if (pagination.hasPrevPage && !isLoading) {
                    handlePageChange(page - 1)
                  }
                }}
              />
            </PaginationItem>

            {/* pageNumbers অ্যারের ওপর .map() চালিয়ে ডায়নামিক পেজ নম্বর */}
            {pageNumbers.map((pageNumber) => (
              <PaginationItem key={pageNumber}>
                <PaginationLink
                  href="#"
                  isActive={pageNumber === page}
                  className={
                    isLoading
                      ? "pointer-events-none opacity-50"
                      : "cursor-pointer"
                  }
                  onClick={(e) => {
                    e.preventDefault()
                    handlePageChange(pageNumber)
                  }}
                >
                  {pageNumber}
                </PaginationLink>
              </PaginationItem>
            ))}

            {/* পরের পেজে যাওয়ার বাটন */}
            <PaginationItem>
              <PaginationNext
                href="#"
                aria-disabled={!pagination.hasNextPage || isLoading}
                tabIndex={!pagination.hasNextPage || isLoading ? -1 : undefined}
                className={
                  !pagination.hasNextPage || isLoading
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
                onClick={(e) => {
                  e.preventDefault()
                  if (pagination.hasNextPage && !isLoading) {
                    handlePageChange(page + 1)
                  }
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  )
}
