"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import {
  Armchair,
  ArrowRight,
  CheckCircle2,
  MapPin,
  TrainFront,
} from "lucide-react"

export type TrainClassType = "SHOVON_CHAIR" | "SNIGDHA" | "AC_B"

export interface TrainCoachDto {
  coachName: string
  classType: TrainClassType
  totalSeats: number
}

export interface TrainRouteStopDto {
  stopOrder: number
  distanceFromOrigin: number
}

export interface TrainFareRuleDto {
  ratePerKm: number
  minimumFare: number
}

export interface TrainRecordDto {
  _id: string
  trainNumber: string
  name: string
  isActive: boolean
  routeStops?: TrainRouteStopDto[]
  coaches?: TrainCoachDto[]
  fareConfig?: Partial<Record<TrainClassType, TrainFareRuleDto>>
}

interface TrainResultCardProps {
  train: TrainRecordDto
  isSelected: boolean
  onSelect: (trainId: string) => void
  onDetailsClick: (train: TrainRecordDto) => void
}

const CLASS_LABELS: Record<TrainClassType, string> = {
  SHOVON_CHAIR: "Shovon Chair",
  SNIGDHA: "Snigdha",
  AC_B: "AC Berth",
}

// প্রতিটি ট্রেনের জন্য মর্ডান ও ক্লিন কার্ড কম্পোনেন্ট; সিলেক্ট করলে ডান পাশের পুরো অংশ জুড়ে Details বাটন দেখায়
export function TrainResultCard({
  train,
  isSelected,
  onSelect,
  onDetailsClick,
}: Readonly<TrainResultCardProps>) {
  const coaches = train.coaches ?? []
  const routeStops = train.routeStops ?? []

  const uniqueClasses = Array.from(
    new Set(coaches.map((coach) => coach.classType))
  )
  const totalSeats = coaches.reduce((sum, coach) => sum + coach.totalSeats, 0)

  const minimumFares = Object.values(train.fareConfig ?? {})
    .map((rule) => rule?.minimumFare)
    .filter((fare): fare is number => typeof fare === "number")
  const startingFare =
    minimumFares.length > 0 ? Math.min(...minimumFares) : null

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      onClick={() => onSelect(train._id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onSelect(train._id)
        }
      }}
      className={cn(
        "group cursor-pointer gap-0 overflow-hidden py-0 [--card-spacing:0px] transition-all duration-200 hover:shadow-md",
        isSelected
          ? "border border-emerald-600 bg-emerald-50/40 shadow-sm ring-2 ring-emerald-500/20"
          : "border border-slate-200 bg-white hover:border-emerald-300"
      )}
    >
      <CardContent className="flex flex-col p-0 sm:flex-row sm:items-stretch sm:justify-between">
        {/* বাম পাশ: ট্রেনের নাম, নম্বর, স্ট্যাটাস এবং ক্লাস/সিট তথ্য */}
        <div className="flex items-start gap-4 p-5">
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 transition-colors",
              isSelected
                ? "bg-emerald-600 text-white ring-emerald-600"
                : "bg-emerald-50 text-emerald-700 ring-emerald-200 group-hover:bg-emerald-100"
            )}
          >
            <TrainFront aria-hidden="true" className="h-6 w-6" />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                {train.name}
              </h3>
              <Badge
                variant="outline"
                className="border-slate-200 bg-slate-50 font-mono text-xs text-slate-700"
              >
                #{train.trainNumber}
              </Badge>
              <Badge
                variant="secondary"
                className={
                  train.isActive
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-600"
                }
              >
                {train.isActive ? "Active" : "Inactive"}
              </Badge>
              {isSelected ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                  Selected
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-slate-400"
                />
                {routeStops.length} Stops
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Armchair
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-slate-400"
                />
                {coaches.length} Coaches • {totalSeats} Seats
              </span>
              {startingFare !== null ? (
                <span className="font-medium text-slate-700">
                  Starts from ৳{startingFare}
                </span>
              ) : null}
            </div>

            {uniqueClasses.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {uniqueClasses.map((classType) => (
                  <Badge
                    key={classType}
                    variant="secondary"
                    className="bg-slate-100 text-[11px] font-medium text-slate-700"
                  >
                    {CLASS_LABELS[classType]}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* ডান পাশ: সিলেক্ট করা হলে পুরো ডান অংশ জুড়ে Details বাটন দেখাবে */}
        <div className="flex items-stretch justify-end">
          {isSelected ? (
            <Button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onDetailsClick(train)
              }}
              className="h-auto min-h-12 w-full rounded-none border-0 bg-emerald-600 bg-clip-border px-8 text-base font-semibold text-white transition-all hover:bg-emerald-700 sm:min-w-44"
            >
              Details
              <ArrowRight aria-hidden="true" className="ml-2 h-5 w-5" />
            </Button>
          ) : (
            <span className="flex items-center px-5 pb-5 text-xs font-medium text-slate-400 transition-colors group-hover:text-emerald-700 sm:py-0 sm:pr-6">
              Click to select
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
