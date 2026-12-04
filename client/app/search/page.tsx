import { SearchPageClient } from "@/components/search/SearchPageClient"
import { SEAT_CLASS_OPTIONS, type SeatClassOption } from "@/lib/search-options"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Search Trains | RailSheba",
  description: "Detailed train search page for RailSheba.",
}

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// URL query parameter থেকে একক স্ট্রিং মান নিরাপদভাবে বের করার হেল্পার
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

// যেকোনো স্টেশন বা স্থানের নাম ফ্রি-টেক্সট হিসেবে সংরক্ষণ ও পরিষ্কার করার হেল্পার
function normalizeStationInput(value: string | undefined): string {
  return (value ?? "").trim().slice(0, 100)
}

// প্রদত্ত আসন শ্রেণিটি সঠিক কি না তা যাচাই করা হচ্ছে
function resolveSeatClass(value: string | undefined): SeatClassOption {
  if (value && SEAT_CLASS_OPTIONS.some((option) => option.value === value)) {
    return value as SeatClassOption
  }
  return "ALL"
}

// হোমপেজের একই সার্চ বক্সটি এখানে প্রদর্শিত হবে; URL query parameter অনুযায়ী প্রাথমিক মান সেট থাকবে
export default async function SearchPage({
  searchParams,
}: Readonly<SearchPageProps>) {
  const resolvedParams = await searchParams

  const from = normalizeStationInput(getQueryParam(resolvedParams, "from"))
  const to = normalizeStationInput(getQueryParam(resolvedParams, "to"))
  const rawDate = getQueryParam(resolvedParams, "date")
  const date =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined
  const seatClass = resolveSeatClass(getQueryParam(resolvedParams, "class"))
  const hasInitialSearch = Boolean(from && to)

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <SearchPageClient
        initialFrom={from}
        initialTo={to}
        initialDate={date}
        initialClass={seatClass}
        hasInitialSearch={hasInitialSearch}
      />
    </main>
  )
}
