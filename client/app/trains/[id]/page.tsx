import { TrainDetailClient } from "@/components/train/TrainDetailClient"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Train Details | RailSheba",
  description:
    "View train route stops, segment fares, coaches, and seat layout on RailSheba.",
}

interface TrainDetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function getQueryParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = params[key]
  if (typeof value === "string") {
    return value
  }
  return Array.isArray(value) ? value[0] : undefined
}

// শুধুমাত্র নিরাপদ অভ্যন্তরীণ সার্চ রাউটে (/search বা /traininfo) ফিরে যাওয়া নিশ্চিত করার হেল্পার
function resolveSafeReturnTo(rawReturnTo: string | undefined): string {
  const trimmed = rawReturnTo?.trim() ?? ""
  if (
    trimmed === "/traininfo" ||
    trimmed === "/search" ||
    trimmed.startsWith("/traininfo?") ||
    trimmed.startsWith("/search?")
  ) {
    return trimmed
  }
  return "/traininfo"
}

// ফিরে যাওয়ার URL থেকে সার্চ ফিল্টার কনটেক্সট (from, to, date, class) বের করা হচ্ছে
function parseSearchContext(returnTo: string): {
  from: string
  to: string
  date?: string
  seatClass: string
} {
  try {
    const parsedUrl = new URL(returnTo, "http://localhost")
    const from = parsedUrl.searchParams.get("from")?.trim() ?? ""
    const to = parsedUrl.searchParams.get("to")?.trim() ?? ""
    const rawDate = parsedUrl.searchParams.get("date")?.trim() ?? ""
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined
    const seatClass = parsedUrl.searchParams.get("class")?.trim() || "ALL"
    return { from, to, date, seatClass }
  } catch {
    return { from: "", to: "", seatClass: "ALL" }
  }
}

// ট্রেন ডিটেইলস পেজ (/trains/[id])
export default async function TrainDetailPage({
  params,
  searchParams,
}: Readonly<TrainDetailPageProps>) {
  const [{ id }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ])

  const safeReturnTo = resolveSafeReturnTo(
    getQueryParam(resolvedSearchParams, "returnTo")
  )
  const searchContext = parseSearchContext(safeReturnTo)

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <TrainDetailClient
        trainId={id}
        returnTo={safeReturnTo}
        searchContext={searchContext}
      />
    </main>
  )
}
