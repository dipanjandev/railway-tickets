import { TrainDetailClient } from "@/components/train/TrainDetailClient"
import {
  getQueryParam,
  resolveSafeSearchReturnTo,
} from "@/lib/auth-redirect"
import { getServerDashboardUser } from "@/lib/dashboard-auth"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Train Details | RailSheba",
  description:
    "View train route stops, segment fares, coaches, and seat layout on RailSheba.",
}

interface TrainDetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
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

  const rawReturnTo = getQueryParam(resolvedSearchParams, "returnTo")
  const safeReturnTo = resolveSafeSearchReturnTo(rawReturnTo)

  // লগইন না থাকলে ইউজারকে ডিটেইলস পেজে ঢুকতে না দিয়ে লগইন পেজে পাঠানো হচ্ছে (লগইন শেষে এখানেই ফিরে আসবে)
  const currentUser = await getServerDashboardUser()
  if (!currentUser) {
    const detailQuery = new URLSearchParams()
    if (rawReturnTo) {
      detailQuery.set("returnTo", safeReturnTo)
    }
    const intendedUrl = detailQuery.toString()
      ? `/trains/${id}?${detailQuery.toString()}`
      : `/trains/${id}`
    redirect(`/login?callbackUrl=${encodeURIComponent(intendedUrl)}`)
  }

  const searchContext = parseSearchContext(safeReturnTo)

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <TrainDetailClient
        trainId={id}
        currentUserId={currentUser.id}
        returnTo={safeReturnTo}
        searchContext={searchContext}
      />
    </main>
  )
}
