"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  TrainFront,
  Trash2,
  Users,
} from "lucide-react"
import { PortalHeader } from "@/components/dashboard/PortalHeader"
import { StatCard } from "@/components/dashboard/StatCard"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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

// ট্রেনের ক্লাস টাইপ (docs/RULES.md এবং docs/SCHEMA_AND_API.md অনুযায়ী)
type ClassType = "SHOVON_CHAIR" | "SNIGDHA" | "AC_B"

interface TrainRouteStopDto {
  stationId: string
  stopOrder: number
  arrivalTimeOffsetMins: number | null
  departureTimeOffsetMins: number | null
  distanceFromOrigin: number
}

interface TrainCoachDto {
  coachName: string
  classType: ClassType
  totalSeats: number
}

interface TrainFareRuleDto {
  ratePerKm: number
  minimumFare: number
}

// সার্ভার (GET /api/v1/trains) থেকে প্রাপ্ত ট্রেন ডকুমেন্টের টাইপ
export interface TrainListItemDto {
  _id: string
  trainNumber: string
  name: string
  routeStops: TrainRouteStopDto[]
  coaches: TrainCoachDto[]
  fareConfig: Record<ClassType, TrainFareRuleDto>
  createdBy: string
  createdByRole?: "operator" | "admin"
  isActive: boolean
  createdAt: string
}

type StatusFilter = "all" | "active" | "inactive"

const STATUS_FILTER_TABS: readonly { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All Trains" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
]

interface TrainListOverviewProps {
  portalRole?: "operator" | "admin"
}

// ট্রেন ব্যবস্থাপনার মূল তালিকা পেজ (নতুন ট্রেন বাটন ও তালিকাভুক্ত ট্রেন অ্যাকশন প্লেসহোল্ডারসহ)
export function TrainListOverview({
  portalRole = "operator",
}: TrainListOverviewProps) {
  const [trains, setTrains] = useState<TrainListItemDto[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")

  const baseTrainsPath =
    portalRole === "admin"
      ? "/dashboard/admin/trains"
      : "/dashboard/operator/trains"
  const newTrainHref = `${baseTrainsPath}/new`

  // কম্পোনেন্ট মাউন্ট হলে Express (/api/v1/trains) থেকে সব ট্রেনের তালিকা লোড করা হচ্ছে
  useEffect(() => {
    let active = true

    apiFetch<TrainListItemDto[]>("/trains")
      .then((data) => {
        if (active) {
          setTrains(data)
          setErrorMessage(null)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          const message =
            error instanceof ApiClientError
              ? error.message
              : error instanceof Error
                ? error.message
                : "সার্ভার থেকে ট্রেনের তালিকা লোড করা যায়নি।"
          setErrorMessage(message)
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  // ম্যানুয়ালি ট্রেনের তালিকা রিফ্রেশ করার হ্যান্ডলার
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    setErrorMessage(null)

    try {
      const data = await apiFetch<TrainListItemDto[]>("/trains")
      setTrains(data)
      toast.add({
        title: "Train List Refreshed",
        description: `সার্ভার থেকে ${data.length}টি ট্রেনের তথ্য আপডেট হয়েছে।`,
        type: "success",
      })
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : "সার্ভার থেকে ট্রেনের তালিকা লোড করা যায়নি।"
      setErrorMessage(message)
      toast.add({
        title: "Refresh Failed",
        description: message,
        type: "error",
      })
    } finally {
      setIsRefreshing(false)
    }
  }, [])

  // সার্চ এবং স্ট্যাটাস ফিল্টার অনুযায়ী ট্রেন তালিকা ফিল্টার করা হচ্ছে
  const filteredTrains = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()

    return trains.filter((train) => {
      if (statusFilter === "active" && !train.isActive) {
        return false
      }
      if (statusFilter === "inactive" && train.isActive) {
        return false
      }
      if (!query) {
        return true
      }

      const matchesName = train.name.toLowerCase().includes(query)
      const matchesNumber = train.trainNumber.toLowerCase().includes(query)
      return matchesName || matchesNumber
    })
  }, [trains, searchTerm, statusFilter])

  // ড্যাশবোর্ড স্ট্যাটাস কার্ডের জন্য সংক্ষিপ্ত পরিসংখ্যান হিসাব
  const stats = useMemo(() => {
    let activeCount = 0
    let totalCoaches = 0
    let totalSeats = 0

    for (const train of trains) {
      if (train.isActive) {
        activeCount += 1
      }
      totalCoaches += train.coaches.length
      for (const coach of train.coaches) {
        totalSeats += coach.totalSeats
      }
    }

    return {
      totalTrains: trains.length,
      activeCount,
      totalCoaches,
      totalSeats,
    }
  }, [trains])

  // TODO: পরবর্তীতে View Details ফিচার ইমপ্লিমেন্ট করা হবে (GET /api/v1/trains/:id বা ডিটেইলস পেজ)
  function handleViewDetailsPlaceholder(train: TrainListItemDto) {
    toast.add({
      title: "View Details (Coming Soon)",
      description: `${train.name} (#${train.trainNumber})-এর বিস্তারিত দেখার পেজ/ডায়ালগ পরবর্তীতে যুক্ত করা হবে।`,
      type: "info",
    })
  }

  // TODO: পরবর্তীতে Update Train ফিচার ইমপ্লিমেন্ট করা হবে (PATCH /api/v1/trains/:id)
  function handleUpdatePlaceholder(train: TrainListItemDto) {
    toast.add({
      title: "Update Train (Coming Soon)",
      description: `${train.name} (#${train.trainNumber}) এডিট ও আপডেট করার ফ্লো পরবর্তীতে যুক্ত করা হবে।`,
      type: "info",
    })
  }

  // TODO: পরবর্তীতে Delete Train ফিচার ইমপ্লিমেন্ট করা হবে (DELETE /api/v1/trains/:id)
  function handleDeletePlaceholder(train: TrainListItemDto) {
    toast.add({
      title: "Delete Train (Coming Soon)",
      description: `${train.name} (#${train.trainNumber}) ডিলিট করার কনফার্মেশন ও API কল পরবর্তীতে যুক্ত করা হবে।`,
      type: "info",
    })
  }

  return (
    <div className="space-y-6">
      {/* ১. পোর্টাল হেডার ও "New Train" বাটন */}
      <PortalHeader
        title="Trains & Coaches"
        description="View registered trains, inspect coach layouts, and manage fleet operations from one place."
        badgeText={portalRole}
        badgeClassName={
          portalRole === "admin"
            ? "border-emerald-800 bg-emerald-800 text-white"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }
        icon={TrainFront}
        iconBgClassName={
          portalRole === "admin"
            ? "bg-emerald-800 text-white"
            : "bg-amber-600 text-white"
        }
        action={
          <Link
            href={newTrainHref}
            className={cn(
              buttonVariants({ variant: "default", size: "default" }),
              "bg-emerald-800 text-white shadow-xs hover:bg-emerald-700"
            )}
          >
            <Plus className="mr-1.5 size-4" />
            New Train
          </Link>
        }
      />

      {/* ২. সংক্ষিপ্ত পরিসংখ্যান কার্ড */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Trains"
          value={stats.totalTrains}
          hint="Saved trains in railway fleet"
          icon={TrainFront}
        />
        <StatCard
          label="Active Fleet"
          value={stats.activeCount}
          hint="Currently operational trains"
          icon={CheckCircle2}
          iconClassName="text-emerald-600"
        />
        <StatCard
          label="Total Coaches"
          value={stats.totalCoaches}
          hint="Configured passenger coaches"
          icon={Layers}
          iconClassName="text-amber-600"
        />
        <StatCard
          label="Total Seats"
          value={stats.totalSeats}
          hint="Seat capacity across all trains"
          icon={Users}
          iconClassName="text-slate-600"
        />
      </div>

      {/* ৩. ট্রেনের মূল তালিকা টেবিল */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">
                Registered Trains Directory
              </CardTitle>
              <CardDescription className="text-sm text-slate-600">
                Inspect saved trains from MongoDB or use View, Update, and
                Delete actions.
              </CardDescription>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleRefresh()}
              disabled={isLoading || isRefreshing}
              className="w-fit border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
            >
              <RefreshCw
                aria-hidden="true"
                className={
                  isRefreshing ? "mr-1.5 size-4 animate-spin" : "mr-1.5 size-4"
                }
              />
              Refresh List
            </Button>
          </div>

          {/* সার্চ ও স্ট্যাটাস ফিল্টার ট্যাব */}
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by train name or number..."
                className="h-9 border-slate-200 bg-slate-50/70 pl-9 text-sm focus-visible:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTER_TABS.map((tab) => {
                const isSelected = statusFilter === tab.value
                return (
                  <Button
                    key={tab.value}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    onClick={() => setStatusFilter(tab.value)}
                    className={
                      isSelected
                        ? "bg-emerald-800 text-white hover:bg-emerald-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
                    }
                  >
                    {tab.label}
                  </Button>
                )
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            /* লোডিং স্কেলেটন */
            <div className="space-y-3 p-6">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-10 rounded-lg" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-44" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                  </div>
                  <Skeleton className="h-8 w-44 rounded-lg" />
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            /* এরর স্টেট */
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertCircle aria-hidden="true" className="size-5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                Unable to load trains from server
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                {errorMessage}
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleRefresh()}
                className="mt-4 bg-emerald-800 text-white hover:bg-emerald-700"
              >
                Try Again
              </Button>
            </div>
          ) : filteredTrains.length === 0 ? (
            /* খালি তালিকা স্টেট */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <TrainFront aria-hidden="true" className="size-6" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                {trains.length === 0
                  ? "No trains registered yet"
                  : "No matching trains found"}
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                {trains.length === 0
                  ? "নতুন ট্রেন যোগ করতে উপরের অথবা নিচের New Train বাটনে ক্লিক করুন।"
                  : "সার্চ কিওয়ার্ড অথবা স্ট্যাটাস ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।"}
              </p>
              {trains.length === 0 && (
                <Link
                  href={newTrainHref}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "mt-4 bg-emerald-800 text-white hover:bg-emerald-700"
                  )}
                >
                  <Plus className="mr-1.5 size-4" />
                  New Train
                </Link>
              )}
            </div>
          ) : (
            /* ট্রেনের তালিকা টেবিল */
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                  <TableHead className="pl-6 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Train
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Route & Distance
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Coaches & Seats
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Added By
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Status
                  </TableHead>
                  <TableHead className="pr-6 text-right text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTrains.map((train) => {
                  const trainTotalSeats = train.coaches.reduce(
                    (sum, coach) => sum + coach.totalSeats,
                    0
                  )
                  const maxDistance =
                    train.routeStops.length > 0
                      ? Math.max(
                          ...train.routeStops.map(
                            (stop) => stop.distanceFromOrigin
                          )
                        )
                      : 0

                  return (
                    <TableRow
                      key={train._id}
                      className="border-slate-100 hover:bg-emerald-50/30"
                    >
                      <TableCell className="py-3.5 pl-6">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800">
                            <TrainFront aria-hidden="true" className="size-4" />
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {train.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              Train #{train.trainNumber}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm text-slate-700">
                          <MapPin
                            aria-hidden="true"
                            className="size-3.5 text-slate-400"
                          />
                          <span>{train.routeStops.length} stops</span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {maxDistance} km total route
                        </p>
                      </TableCell>

                      <TableCell>
                        <p className="text-sm font-medium text-slate-800">
                          {train.coaches.length}{" "}
                          {train.coaches.length === 1 ? "coach" : "coaches"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {trainTotalSeats} seats total
                        </p>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            train.createdByRole === "admin"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900 capitalize"
                              : "border-amber-200 bg-amber-50 text-amber-900 capitalize"
                          }
                        >
                          {train.createdByRole ?? "operator"}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant={train.isActive ? "default" : "secondary"}
                          className={
                            train.isActive
                              ? "bg-emerald-700 text-white"
                              : "bg-slate-100 text-slate-600"
                          }
                        >
                          {train.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>

                      <TableCell className="pr-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`${baseTrainsPath}/${encodeURIComponent(train._id)}/tickets`}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "sm" }),
                              "h-8 border-emerald-200 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900"
                            )}
                            title="View tickets for this train"
                          >
                            <Ticket aria-hidden="true" className="mr-1 size-3.5" />
                            Tickets
                          </Link>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewDetailsPlaceholder(train)}
                            className="h-8 border-slate-200 text-slate-700 hover:bg-slate-100"
                            title="View train details"
                          >
                            <Eye className="mr-1 size-3.5" />
                            Details
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleUpdatePlaceholder(train)}
                            className="h-8 border-slate-200 text-slate-700 hover:bg-amber-50 hover:text-amber-900"
                            title="Update train"
                          >
                            <Pencil className="mr-1 size-3.5" />
                            Update
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeletePlaceholder(train)}
                            className="h-8 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                            title="Delete train"
                          >
                            <Trash2 className="mr-1 size-3.5" />
                            Delete
                          </Button>
                        </div>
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
  )
}
