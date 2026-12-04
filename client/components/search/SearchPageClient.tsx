"use client"

import {
  SearchForm,
  type SearchSubmitPayload,
} from "@/components/search/SearchForm"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { ApiClientError, apiFetch } from "@/lib/api-client"
import type { SeatClassOption } from "@/lib/search-options"
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  TrainFront,
} from "lucide-react"
import { useEffect, useState } from "react"

// ব্যাকএন্ড (/api/v1/trains) থেকে প্রাপ্ত প্রতিটি ট্রেনের মূল টাইপ
interface TrainRecordDto {
  _id: string
  trainNumber: string
  name: string
  isActive: boolean
}

interface TrainFetchResult {
  requestKey: string
  trains: TrainRecordDto[] | null
  error: string | null
}

export interface SearchPageClientProps {
  initialFrom: string
  initialTo: string
  initialDate?: string
  initialClass: SeatClassOption
  hasInitialSearch: boolean
}

// সার্চ পেজের ক্লায়েন্ট র‍্যাপার: সার্চ বাটনে ক্লিক হলে সার্চ ফিল্টার অনুযায়ী ট্রেন লোড করে মোট সংখ্যা দেখায়
export function SearchPageClient({
  initialFrom,
  initialTo,
  initialDate,
  initialClass,
  hasInitialSearch,
}: Readonly<SearchPageClientProps>) {
  const [fetchResult, setFetchResult] = useState<TrainFetchResult | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)

  const currentSearchKey = hasInitialSearch
    ? JSON.stringify([initialFrom, initialTo, initialDate ?? "", initialClass])
    : ""
  const activeRequestKey = currentSearchKey
    ? `${currentSearchKey}::${reloadNonce}`
    : ""

  // হোমপেজ বা সার্চ পেজ থেকে Search Trains সাবমিট করা হলে নির্বাচিত ফিল্টার দিয়ে সার্ভার থেকে ট্রেন লোড করা হচ্ছে
  useEffect(() => {
    if (!activeRequestKey) {
      return
    }

    let isMounted = true

    const query = new URLSearchParams({
      from: initialFrom,
      to: initialTo,
      class: initialClass,
    })
    if (initialDate) {
      query.set("date", initialDate)
    }

    apiFetch<TrainRecordDto[]>(`/trains?${query.toString()}`)
      .then((data) => {
        if (isMounted) {
          setFetchResult({
            requestKey: activeRequestKey,
            trains: data,
            error: null,
          })
        }
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : error instanceof Error
              ? error.message
              : "Failed to load trains from server."
        setFetchResult({
          requestKey: activeRequestKey,
          trains: null,
          error: message,
        })
        toast.add({
          title: "Train Load Failed",
          description: message,
          type: "error",
        })
      })

    return () => {
      isMounted = false
    }
  }, [activeRequestKey, initialFrom, initialTo, initialDate, initialClass])

  // বর্তমান রিকোয়েস্ট কী-এর সাথে মিল রেখে লোডিং, এরর ও ট্রেন লিস্ট ডিরাইভ করা হচ্ছে
  const isCurrentResultReady =
    Boolean(activeRequestKey) && fetchResult?.requestKey === activeRequestKey
  const isLoading = Boolean(activeRequestKey) && !isCurrentResultReady
  const errorMessage = isCurrentResultReady ? fetchResult.error : null
  const trains = isCurrentResultReady ? fetchResult.trains : null

  // একই সার্চ ইনপুটে আবার Search Trains ক্লিক করলে ডেটা পুনরায় লোড করার হ্যান্ডলার
  function handleSearchSubmit(payload: SearchSubmitPayload): void {
    const submittedKey = JSON.stringify([
      payload.from,
      payload.to,
      payload.date,
      payload.seatClass,
    ])

    if (hasInitialSearch && submittedKey === currentSearchKey) {
      setReloadNonce((prev) => prev + 1)
    }
  }

  return (
    <div className="space-y-6">
      <SearchForm
        key={JSON.stringify([
          initialFrom,
          initialTo,
          initialDate ?? "today",
          initialClass,
        ])}
        initialFrom={initialFrom}
        initialTo={initialTo}
        initialDate={initialDate}
        initialClass={initialClass}
        onSearchSubmit={handleSearchSubmit}
      />

      {!hasInitialSearch ? (
        <Card className="border-dashed border-slate-300 bg-white/80">
          <CardContent className="flex flex-col items-center justify-center py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Search aria-hidden="true" className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              Enter your origin and destination to load trains
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Click the Search Trains button above to fetch train data and view
              the total count.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {hasInitialSearch && isLoading ? (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center gap-3 pb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-base text-slate-900">
                Searching trains...
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Loading trains matching {initialFrom} → {initialTo}.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Skeleton className="h-10 w-44 rounded-lg" />
          </CardContent>
        </Card>
      ) : null}

      {hasInitialSearch && !isLoading && errorMessage ? (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
              />
              <div>
                <p className="text-sm font-semibold text-red-900">
                  Unable to load trains
                </p>
                <p className="mt-0.5 text-xs text-red-700">{errorMessage}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReloadNonce((prev) => prev + 1)}
              className="shrink-0 border-red-300 bg-white text-red-700 hover:bg-red-50"
            >
              <RefreshCw aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {hasInitialSearch && !isLoading && !errorMessage && trains !== null ? (
        <Card className="border-emerald-200/80 bg-white shadow-sm">
          <CardContent className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                <TrainFront aria-hidden="true" className="h-6 w-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-slate-600">
                    Matching Trains Found
                  </p>
                  <Badge
                    variant="secondary"
                    className="bg-emerald-50 text-emerald-800"
                  >
                    {initialClass === "ALL" ? "All Classes" : initialClass}
                  </Badge>
                </div>
                <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {trains.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Route: {initialFrom} → {initialTo}
                  {initialDate ? ` • ${initialDate}` : ""}
                  {trains.length === 0
                    ? " — No active trains found for this filter."
                    : ""}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
