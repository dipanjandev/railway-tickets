"use client"

import {
  SearchForm,
  type SearchSubmitPayload,
} from "@/components/search/SearchForm"
import {
  TrainResultCard,
  type TrainRecordDto,
} from "@/components/search/TrainResultCard"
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
import { useSession } from "@/lib/auth-client"
import type { SeatClassOption } from "@/lib/search-options"
import { AlertCircle, Loader2, RefreshCw, TrainFront } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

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
}

// সার্চ পেজের ক্লায়েন্ট র‍্যাপার: সার্চ বক্স খালি থাকলে সব ট্রেন এবং ফিল্টার দিলে ম্যাচিং ট্রেনের মোট সংখ্যা দেখায়
export function SearchPageClient({
  initialFrom,
  initialTo,
  initialDate,
  initialClass,
}: Readonly<SearchPageClientProps>) {
  const router = useRouter()
  const { data: session, isPending: isSessionPending } = useSession()
  const [fetchResult, setFetchResult] = useState<TrainFetchResult | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)
  const [selectedTrainId, setSelectedTrainId] = useState<string | null>(null)

  const hasActiveFilter = Boolean(
    initialFrom || initialTo || initialClass !== "ALL"
  )

  const currentSearchKey = JSON.stringify([
    initialFrom,
    initialTo,
    hasActiveFilter ? (initialDate ?? "") : "",
    initialClass,
  ])
  const activeRequestKey = `${currentSearchKey}::${reloadNonce}`

  // সার্চ ফিল্টার থাকলে ফিল্টার অনুযায়ী, আর সার্চ বক্স খালি থাকলে সব ট্রেন সার্ভার থেকে লোড করা হচ্ছে
  useEffect(() => {
    let isMounted = true

    let endpoint = "/trains"
    if (hasActiveFilter) {
      const query = new URLSearchParams()
      if (initialFrom) {
        query.set("from", initialFrom)
      }
      if (initialTo) {
        query.set("to", initialTo)
      }
      if (initialDate) {
        query.set("date", initialDate)
      }
      query.set("class", initialClass)
      endpoint = `/trains?${query.toString()}`
    }

    apiFetch<TrainRecordDto[]>(endpoint)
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
  }, [
    activeRequestKey,
    hasActiveFilter,
    initialFrom,
    initialTo,
    initialDate,
    initialClass,
  ])

  // বর্তমান রিকোয়েস্ট কী-এর সাথে মিল রেখে লোডিং, এরর ও ট্রেন লিস্ট ডিরাইভ করা হচ্ছে
  const isCurrentResultReady = fetchResult?.requestKey === activeRequestKey
  const isLoading = !isCurrentResultReady
  const errorMessage = isCurrentResultReady ? fetchResult.error : null
  const trains = isCurrentResultReady ? fetchResult.trains : null

  // একই সার্চ ইনপুটে আবার Search Trains ক্লিক করলে ডেটা পুনরায় লোড করার হ্যান্ডলার
  function handleSearchSubmit(payload: SearchSubmitPayload): void {
    const nextHasFilter = Boolean(
      payload.from || payload.to || payload.seatClass !== "ALL"
    )
    const submittedKey = JSON.stringify([
      payload.from,
      payload.to,
      nextHasFilter ? payload.date : "",
      payload.seatClass,
    ])

    if (submittedKey === currentSearchKey) {
      setReloadNonce((prev) => prev + 1)
    }
  }

  // সার্চ রুট বা ফিল্টারের বিবরণ দেখানোর টেক্সট তৈরি করা হচ্ছে
  const routeSummary =
    initialFrom && initialTo
      ? `Route: ${initialFrom} → ${initialTo}`
      : initialFrom
        ? `From: ${initialFrom}`
        : initialTo
          ? `To: ${initialTo}`
          : "All routes"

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

      {isLoading ? (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center gap-3 pb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-base text-slate-900">
                {hasActiveFilter ? "Searching trains..." : "Loading all trains..."}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {hasActiveFilter
                  ? `Loading trains for ${routeSummary}.`
                  : "Fetching all trains from the server."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Skeleton className="h-10 w-44 rounded-lg" />
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && errorMessage ? (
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

      {!isLoading && !errorMessage && trains !== null ? (
        <div className="space-y-4">
          <Card className="border-emerald-200/80 bg-white shadow-sm">
            <CardContent className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  <TrainFront aria-hidden="true" className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-600">
                      {hasActiveFilter ? "Matching Trains Found" : "Total Trains"}
                    </p>
                    <Badge
                      variant="secondary"
                      className="bg-emerald-50 text-emerald-800"
                    >
                      {!hasActiveFilter
                        ? "All Trains"
                        : initialClass === "ALL"
                          ? "All Classes"
                          : initialClass}
                    </Badge>
                  </div>
                  <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {trains.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {hasActiveFilter
                      ? `${routeSummary}${initialDate ? ` • ${initialDate}` : ""}`
                      : "Showing total count of all trains (enter stations above to filter)."}
                    {hasActiveFilter && trains.length === 0
                      ? " — No active trains found for this filter."
                      : ""}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {trains.length > 0 ? (
            <div className="grid gap-3">
              {trains.map((train) => (
                <TrainResultCard
                  key={train._id}
                  train={train}
                  isSelected={selectedTrainId === train._id}
                  onSelect={(trainId) =>
                    setSelectedTrainId((prev) =>
                      prev === trainId ? null : trainId
                    )
                  }
                  onDetailsClick={(selectedTrain) => {
                    // ডিটেইল পেজ থেকে ফিরে এলে ঠিক আগের সার্চ পেজ ও ফিল্টারে ফিরিয়ে আনতে বর্তমান URL সংরক্ষণ করা হচ্ছে
                    const currentSearchUrl =
                      typeof window !== "undefined"
                        ? `${window.location.pathname}${window.location.search}`
                        : "/traininfo"
                    const detailQuery = new URLSearchParams({
                      returnTo: currentSearchUrl,
                    })
                    const targetDetailUrl = `/trains/${selectedTrain._id}?${detailQuery.toString()}`

                    // লগইন না থাকলে ডিটেইলস পেজে না নিয়ে callbackUrl-সহ লগইন পেজে পাঠানো হচ্ছে
                    if (!isSessionPending && !session?.user) {
                      toast.add({
                        title: "Login Required",
                        description:
                          "Please sign in first to view train details and select seats.",
                        type: "info",
                      })
                      router.push(
                        `/login?callbackUrl=${encodeURIComponent(targetDetailUrl)}`
                      )
                      return
                    }

                    router.push(targetDetailUrl)
                  }}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
