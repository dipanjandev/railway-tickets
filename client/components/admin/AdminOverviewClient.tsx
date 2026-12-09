"use client"

import { DashboardFeatureCard } from "@/components/dashboard/DashboardFeatureCard"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { StatCard } from "@/components/dashboard/StatCard"
import type { TrainClassType } from "@/components/search/TrainResultCard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { ApiClientError, apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import type {
  AdminClassBreakdownItemDto,
  AdminOverviewPeriod,
  AdminOverviewStatsDto,
} from "@/types/admin"
import { CLASS_DISPLAY_META } from "@/types/booking"
import {
  AlertCircle,
  Armchair,
  ArrowRight,
  Banknote,
  CalendarClock,
  CreditCard,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Ticket,
  TrainFront,
  TrendingUp,
  UserCog,
  Users,
} from "lucide-react"
import Link from "next/link"
import type { ComponentType } from "react"
import { useEffect, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

interface AdminOverviewClientProps {
  currentUserId: string
}

interface AdminCapabilityCard {
  title: string
  description: string
  href: string
  icon: ComponentType<{ className?: string }>
}

type TrendMetricKey = "revenue" | "seatsBooked"

const PERIOD_OPTIONS: ReadonlyArray<{
  value: AdminOverviewPeriod
  label: string
}> = [
  { value: "all", label: "All time" },
  { value: "30", label: "Last 30 days" },
  { value: "7", label: "Last 7 days" },
]

const CLASS_ORDER: readonly TrainClassType[] = [
  "SHOVON_CHAIR",
  "SNIGDHA",
  "AC_B",
]

const CLASS_BAR_COLORS: Record<TrainClassType, string> = {
  SHOVON_CHAIR: "bg-slate-600",
  SNIGDHA: "bg-amber-600",
  AC_B: "bg-emerald-700",
}

const TREND_CHART_CONFIG: ChartConfig = {
  revenue: {
    label: "Paid revenue (BDT)",
    color: "#065f46",
  },
  seatsBooked: {
    label: "Seats sold",
    color: "#d97706",
  },
}

// docs/RULES.md (Section 3.3) অনুযায়ী অ্যাডমিনের সকল ম্যানেজমেন্ট মডিউল
const ADMIN_CAPABILITIES: readonly AdminCapabilityCard[] = [
  {
    title: "Manage Stations",
    description:
      "Create railway stations, manage unique station codes, cities, and route distances.",
    href: "/dashboard/admin/stations",
    icon: MapPin,
  },
  {
    title: "Manage Trains & Coaches",
    description:
      "Configure train routes with StopOrder, SHOVON_CHAIR / SNIGDHA / AC_B coaches, and fareConfig.",
    href: "/dashboard/admin/trains",
    icon: TrainFront,
  },
  {
    title: "Manage Daily Schedules",
    description:
      "Publish daily trip schedules and control ACTIVE, DELAYED, or CANCELLED states.",
    href: "/dashboard/admin/schedules",
    icon: CalendarClock,
  },
  {
    title: "User & Operator Roles",
    description:
      "Promote registered accounts between user (Passenger), operator, and admin.",
    href: "/dashboard/admin/users",
    icon: UserCog,
  },
  {
    title: "SSLCommerz Payments Audit",
    description:
      "Review initiated, paid, failed, and refunded SSLCommerz gateway records.",
    href: "/dashboard/admin/payments",
    icon: CreditCard,
  },
]

// BDT টাকাকে কমা ও দশমিক ছাড়া পড়তে সহজ ফরম্যাটে দেখানোর হেল্পার
function formatBdt(amount: number): string {
  return `BDT ${new Intl.NumberFormat("en-US").format(Math.round(amount))}`
}

// পূর্ণসংখ্যা গণনা কমা দিয়ে দেখানোর হেল্পার
function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value)
}

// যাত্রার তারিখ ("YYYY-MM-DD") চার্ট অক্ষের জন্য সংক্ষিপ্ত ফরম্যাটে রূপান্তর
function formatShortDate(journeyDate: string): string {
  const parsed = new Date(`${journeyDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return journeyDate
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
  }).format(parsed)
}

// রিপোর্ট তৈরির সময় (generatedAt) স্থানীয় সময় অনুযায়ী দেখানোর হেল্পার
function formatGeneratedTimestamp(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed)
}

// লোডিং অবস্থায় পেজের আকৃতি ঠিক রাখতে স্কেলেটন গ্রিড
function AdminOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="border-slate-200 bg-white">
            <CardHeader className="space-y-2 pb-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-36" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-3.5 w-44" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="border-slate-200 bg-white lg:col-span-7">
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full rounded-xl" />
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white lg:col-span-5">
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    </div>
  )
}

// অ্যাডমিন ড্যাশবোর্ড ওভারভিউ পেজে GET /api/v1/admin/overview-stats ডেটা লোড ও প্রদর্শনের মূল ক্লায়েন্ট কম্পোনেন্ট
export function AdminOverviewClient({
  currentUserId,
}: Readonly<AdminOverviewClientProps>) {
  const [period, setPeriod] = useState<AdminOverviewPeriod>("all")
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>("revenue")
  const [stats, setStats] = useState<AdminOverviewStatsDto | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)

  // সময়সীমা পরিবর্তন বা রিফ্রেশ ক্লিক করলে Express API থেকে নতুন সারসংক্ষেপ ডেটা আনা হচ্ছে
  useEffect(() => {
    let isMounted = true
    const isManualRefresh = reloadNonce > 0

    const endpoint =
      period === "all"
        ? "/admin/overview-stats"
        : `/admin/overview-stats?days=${period}`

    apiFetch<AdminOverviewStatsDto>(endpoint, {
      headers: {
        "x-user-id": currentUserId,
      },
    })
      .then((response) => {
        if (!isMounted) {
          return
        }
        setStats(response)
        setErrorMessage(null)
        if (isManualRefresh) {
          toast.add({
            title: "Overview updated",
            description: "Latest railway booking and fleet figures loaded.",
            type: "success",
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
              : "Failed to load admin overview metrics."

        setErrorMessage(message)
        if (isManualRefresh) {
          toast.add({
            title: "Could not refresh overview",
            description: message,
            type: "error",
          })
        }
      })
      .finally(() => {
        if (!isMounted) {
          return
        }
        setIsLoading(false)
        setIsRefreshing(false)
      })

    return () => {
      isMounted = false
    }
  }, [currentUserId, period, reloadNonce])

  // ৩টি কোচ শ্রেণিকে (SHOVON_CHAIR, SNIGDHA, AC_B) নির্দিষ্ট ক্রমে সাজানো হচ্ছে যাতে ডেটা না থাকলেও কার্ড শূন্যসহ দেখায়
  const orderedClassBreakdown = useMemo<AdminClassBreakdownItemDto[]>(() => {
    const classMap = new Map<TrainClassType, AdminClassBreakdownItemDto>()
    for (const item of stats?.byClass ?? []) {
      classMap.set(item.classType, item)
    }
    return CLASS_ORDER.map(
      (classType) =>
        classMap.get(classType) ?? {
          classType,
          bookingsCount: 0,
          seatsBooked: 0,
          revenue: 0,
        }
    )
  }, [stats])

  // দৈনিক যাত্রার তারিখগুলো চার্টের উপযোগী সংক্ষিপ্ত লেবেলসহ তৈরি করা হচ্ছে
  const chartData = useMemo(() => {
    return (stats?.dailyTrend ?? []).map((entry) => ({
      journeyDate: entry.journeyDate,
      dateLabel: formatShortDate(entry.journeyDate),
      revenue: Math.round(entry.revenue),
      seatsBooked: entry.seatsBooked,
      bookingsCount: entry.bookingsCount,
    }))
  }, [stats])

  const handlePeriodChange = (nextPeriod: AdminOverviewPeriod) => {
    if (nextPeriod === period) {
      return
    }
    setIsRefreshing(true)
    setPeriod(nextPeriod)
  }

  const handleManualRefresh = () => {
    setIsRefreshing(true)
    setReloadNonce((prev) => prev + 1)
  }

  const totalClassRevenue = orderedClassBreakdown.reduce(
    (sum, item) => sum + item.revenue,
    0
  )
  const topTrainMaxRevenue = stats?.topTrains[0]?.revenue ?? 0

  return (
    <div className="space-y-6">
      {/* সময়সীমা ফিল্টার ও রিফ্রেশ বাটনসহ অ্যাডমিন পোর্টাল হেডার */}
      <PortalHeader
        title="Admin Portal"
        description="Operational summary across bookings, paid revenue, active train fleet, and role directories."
        badgeText="admin"
        badgeClassName="border-emerald-800 bg-emerald-800 text-white"
        icon={ShieldCheck}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Overview timeframe filter"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              {PERIOD_OPTIONS.map((option) => {
                const isActive = period === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handlePeriodChange(option.value)}
                    disabled={isLoading}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                      isActive
                        ? "bg-emerald-800 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleManualRefresh}
              disabled={isLoading || isRefreshing}
              className="h-9 rounded-xl border-slate-200 px-3 text-xs font-semibold text-slate-700"
            >
              <RefreshCw
                aria-hidden="true"
                className={cn(
                  "mr-1.5 h-3.5 w-3.5",
                  isRefreshing && "animate-spin"
                )}
              />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      {isLoading ? <AdminOverviewSkeleton /> : null}

      {!isLoading && errorMessage && !stats ? (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
              />
              <div>
                <p className="text-sm font-semibold text-red-950">
                  Failed to load admin overview analytics
                </p>
                <p className="mt-1 text-xs text-red-800">{errorMessage}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleManualRefresh}
              className="border-red-300 bg-white text-red-900 hover:bg-red-100"
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {!isLoading && stats ? (
        <div
          className={cn(
            "space-y-6 transition-opacity",
            isRefreshing && "opacity-70"
          )}
        >
          {/* প্রাইমারি KPI সারসংক্ষেপ (Revenue, Confirmed Bookings, Seats Sold, Fleet) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Paid Revenue"
              value={formatBdt(stats.kpis.paidRevenue)}
              hint={`Avg order ${formatBdt(stats.kpis.averageOrderValue)} per confirmed booking`}
              icon={Banknote}
              iconClassName="text-emerald-700"
            />
            <StatCard
              label="Confirmed Bookings"
              value={formatCount(stats.kpis.confirmedBookings)}
              hint={`${formatCount(stats.kpis.totalBookings)} total (${formatCount(stats.kpis.activeLocks)} locked, ${formatCount(stats.kpis.cancelledBookings)} cancelled)`}
              icon={Ticket}
              iconClassName="text-emerald-700"
            />
            <StatCard
              label="Total Seats Sold"
              value={formatCount(stats.kpis.totalSeatsSold)}
              hint="Confirmed passenger seats across all segments"
              icon={Armchair}
              iconClassName="text-amber-600"
            />
            <StatCard
              label="Active Train Fleet"
              value={`${formatCount(stats.fleet.activeTrains)} / ${formatCount(stats.fleet.totalTrains)}`}
              hint={`${formatCount(stats.fleet.inactiveTrains)} inactive trains in master directory`}
              icon={TrainFront}
              iconClassName="text-slate-700"
            />
          </div>

          {/* মাঝের বিশ্লেষণ অংশ: বামে দৈনিক যাত্রার চার্ট এবং ডানে কোচ শ্রেণি ও অ্যাকাউন্ট ডিরেক্টরি */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="border-slate-200 bg-white lg:col-span-7">
              <CardHeader className="flex flex-col justify-between gap-3 pb-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <TrendingUp
                      aria-hidden="true"
                      className="h-4 w-4 text-emerald-700"
                    />
                    <span>Journey date trend</span>
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Confirmed bookings aggregated by journey date
                    {stats.periodDays
                      ? ` (created in last ${stats.periodDays} days)`
                      : " (all recorded bookings)"}
                  </CardDescription>
                </div>

                <div
                  role="group"
                  aria-label="Trend metric toggle"
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setTrendMetric("revenue")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      trendMetric === "revenue"
                        ? "bg-white text-emerald-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Revenue
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMetric("seatsBooked")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      trendMetric === "seatsBooked"
                        ? "bg-white text-amber-800 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Seats
                  </button>
                </div>
              </CardHeader>

              <CardContent>
                {chartData.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
                    <CalendarClock
                      aria-hidden="true"
                      className="h-6 w-6 text-slate-400"
                    />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      No confirmed journey data in this timeframe
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Switch back to All time or complete a booking to see daily trends.
                    </p>
                  </div>
                ) : (
                  <ChartContainer
                    config={TREND_CHART_CONFIG}
                    className="h-64 w-full"
                  >
                    <BarChart
                      data={chartData}
                      margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis
                        dataKey="dateLabel"
                        tickLine={false}
                        axisLine={false}
                        tickMargin={8}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={58}
                        tickFormatter={(val: number) =>
                          trendMetric === "revenue"
                            ? val >= 1000
                              ? `${Math.round(val / 1000)}k`
                              : `${val}`
                            : `${val}`
                        }
                      />
                      <ChartTooltip
                        content={
                          <ChartTooltipContent
                            formatter={(value, name) => {
                              const numericVal =
                                typeof value === "number"
                                  ? value
                                  : Number(value)
                              if (name === "revenue") {
                                return (
                                  <span className="font-semibold tabular-nums text-emerald-900">
                                    {formatBdt(numericVal)}
                                  </span>
                                )
                              }
                              return (
                                <span className="font-semibold tabular-nums text-amber-900">
                                  {formatCount(numericVal)} seats
                                </span>
                              )
                            }}
                          />
                        }
                      />
                      <Bar
                        dataKey={trendMetric}
                        fill={
                          trendMetric === "revenue"
                            ? "var(--color-revenue)"
                            : "var(--color-seatsBooked)"
                        }
                        radius={[6, 6, 0, 0]}
                        maxBarSize={44}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            {/* ডান কলাম: কোচ শ্রেণি অনুযায়ী আয় ও ইউজার রোল সারসংক্ষেপ */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <Card className="border-slate-200 bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold text-slate-900">
                    Class breakdown
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Confirmed revenue and seat volume by coach class
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {orderedClassBreakdown.map((item) => {
                    const meta = CLASS_DISPLAY_META[item.classType]
                    const sharePct =
                      totalClassRevenue > 0
                        ? Math.round((item.revenue / totalClassRevenue) * 100)
                        : 0

                    return (
                      <div key={item.classType} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
                                meta.badgeClass
                              )}
                            >
                              {meta.label}
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {formatCount(item.seatsBooked)} seats (
                              {formatCount(item.bookingsCount)} bookings)
                            </span>
                          </div>
                          <span className="font-semibold tabular-nums text-slate-900">
                            {formatBdt(item.revenue)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-300",
                              CLASS_BAR_COLORS[item.classType]
                            )}
                            style={{ width: `${sharePct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white">
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                      <Users
                        aria-hidden="true"
                        className="h-4 w-4 text-emerald-700"
                      />
                      <span>User accounts</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      {formatCount(stats.users.totalUsers)} registered accounts in system
                    </CardDescription>
                  </div>
                  <Link
                    href="/dashboard/admin/users"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-700"
                  >
                    <span>Manage</span>
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </Link>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                      <p className="text-xs text-slate-500">Passengers</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
                        {formatCount(stats.users.passengerCount)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2.5">
                      <p className="text-xs text-amber-900">Operators</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-amber-950">
                        {formatCount(stats.users.operatorCount)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
                      <p className="text-xs text-emerald-900">Admins</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-950">
                        {formatCount(stats.users.adminCount)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* সর্বাধিক আয়কারী শীর্ষ ৫টি ট্রেনের টেবিল ও সরাসরি টিকিট তালিকার লিংক */}
          <Card className="border-slate-200 bg-white">
            <CardHeader className="flex flex-col justify-between gap-2 pb-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="text-base font-semibold text-slate-900">
                  Top trains by revenue
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Highest-performing services sorted by confirmed ticket revenue
                </CardDescription>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Updated {formatGeneratedTimestamp(stats.generatedAt)}
              </span>
            </CardHeader>

            <CardContent className="p-0">
              {stats.topTrains.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  No confirmed train bookings recorded for the selected window.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                      <TableHead className="pl-6">Train</TableHead>
                      <TableHead className="text-right">Bookings</TableHead>
                      <TableHead className="text-right">Seats sold</TableHead>
                      <TableHead className="text-right">Paid revenue</TableHead>
                      <TableHead className="pr-6 text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.topTrains.map((train) => {
                      const barWidth =
                        topTrainMaxRevenue > 0
                          ? Math.max(
                              8,
                              Math.round(
                                (train.revenue / topTrainMaxRevenue) * 100
                              )
                            )
                          : 0

                      return (
                        <TableRow key={train.trainId}>
                          <TableCell className="pl-6">
                            <div className="flex items-center gap-2.5">
                              <Badge
                                variant="outline"
                                className="border-slate-200 bg-slate-50 font-mono text-xs text-slate-700"
                              >
                                #{train.trainNumber}
                              </Badge>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                  {train.trainName}
                                </p>
                                <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-emerald-700"
                                    style={{ width: `${barWidth}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-slate-700">
                            {formatCount(train.bookingsCount)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-slate-700">
                            {formatCount(train.seatsBooked)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                            {formatBdt(train.revenue)}
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <Link
                              href={`/dashboard/admin/trains/${train.trainId}/tickets`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-700"
                            >
                              <span>Tickets</span>
                              <ArrowRight
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                            </Link>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* বিদ্যমান অ্যাডমিন ম্যানেজমেন্ট মডিউলগুলোর দ্রুত নেভিগেশন গ্রিড */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">
            Administration modules
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ADMIN_CAPABILITIES.map((item) => (
            <DashboardFeatureCard
              key={item.title}
              title={item.title}
              description={item.description}
              icon={item.icon}
              href={item.href}
              actionLabel="Open"
            />
          ))}
        </div>
      </section>
    </div>
  )
}
