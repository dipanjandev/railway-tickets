"use client"

import {
  SEAT_CLASS_OPTIONS,
  SUGGESTED_STATION_NAMES,
  type SeatClassOption,
} from "@/lib/search-options"
import { cn } from "@/lib/utils"
import {
  AlertCircle,
  ArrowLeftRight,
  Calendar,
  MapPin,
  Search,
} from "lucide-react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { useRouter } from "next/navigation"
import { type FormEvent, useId, useState } from "react"

export interface SearchSubmitPayload {
  from: string
  to: string
  date: string
  seatClass: SeatClassOption
}

export interface SearchFormProps {
  initialFrom?: string
  initialTo?: string
  initialDate?: string
  initialClass?: SeatClassOption
  className?: string
  onSearchSubmit?: (payload: SearchSubmitPayload) => void
}

// লোকাল টাইমজোন অনুযায়ী আজকের তারিখ YYYY-MM-DD ফরম্যাটে বের করার হেল্পার
function getTodayLocalDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// হোমপেজ ও সার্চ পেজে একই ট্রেন সার্চ কার্ড দেখানোর শেয়ার্ড ফর্ম কম্পোনেন্ট
export function SearchForm({
  initialFrom = "",
  initialTo = "",
  initialDate,
  initialClass = "ALL",
  className,
  onSearchSubmit,
}: Readonly<SearchFormProps>) {
  const router = useRouter()
  const stationDatalistId = useId()
  const [todayDate] = useState<string>(() => getTodayLocalDate())
  const [fromStation, setFromStation] = useState<string>(initialFrom)
  const [toStation, setToStation] = useState<string>(initialTo)
  const [journeyDate, setJourneyDate] = useState<string>(
    () => initialDate ?? getTodayLocalDate()
  )
  const [seatClass, setSeatClass] = useState<SeatClassOption>(initialClass)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [swapCount, setSwapCount] = useState<number>(0)

  // উৎস ও গন্তব্য স্টেশন অদলবদল করার ফাংশন
  function handleSwapStations(): void {
    setFromStation(toStation)
    setToStation(fromStation)
    setSwapCount((prev) => prev + 1)
    setErrorMessage(null)
  }

  function handleFromChange(value: string): void {
    setFromStation(value)
    if (errorMessage) {
      setErrorMessage(null)
    }
  }

  function handleToChange(value: string): void {
    setToStation(value)
    if (errorMessage) {
      setErrorMessage(null)
    }
  }

  // ফর্ম সাবমিট করলে ইনপুট যাচাই করে /search পেজে নেভিগেট করা হচ্ছে (সার্চ বক্স খালি থাকলে সব ট্রেন দেখাবে)
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()

    const trimmedFrom = fromStation.trim()
    const trimmedTo = toStation.trim()

    if (
      trimmedFrom &&
      trimmedTo &&
      trimmedFrom.toLowerCase() === trimmedTo.toLowerCase()
    ) {
      setErrorMessage(
        "Origin and destination cannot be the same. Enter a different place."
      )
      return
    }

    if (!journeyDate) {
      setErrorMessage("Please choose a valid journey date.")
      return
    }

    setErrorMessage(null)

    const query = new URLSearchParams()
    if (trimmedFrom) {
      query.set("from", trimmedFrom)
    }
    if (trimmedTo) {
      query.set("to", trimmedTo)
    }
    query.set("date", journeyDate)
    query.set("class", seatClass)

    onSearchSubmit?.({
      from: trimmedFrom,
      to: trimmedTo,
      date: journeyDate,
      seatClass,
    })

    router.push(`/search?${query.toString()}`)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "rounded-2xl border border-slate-200/80 bg-white p-5 text-slate-900 shadow-2xl sm:p-7",
          className
        )}
      >
        <form onSubmit={handleSubmit} noValidate>
          {/* ইউজার যাতে যেকোনো জায়গার নাম লিখতে পারেন এবং চাইলে প্রচলিত নাম থেকে অটোকমপ্লিট সাজেশনও পান */}
          <datalist id={stationDatalistId}>
            {SUGGESTED_STATION_NAMES.map((stationName) => (
              <option key={stationName} value={stationName} />
            ))}
          </datalist>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            {/* From + Swap + To Station Group */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end md:col-span-6">
              <div>
                <label
                  htmlFor="from-station"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <MapPin
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-700"
                  />
                  <span>From Station</span>
                </label>
                <input
                  id="from-station"
                  name="fromStation"
                  type="text"
                  list={stationDatalistId}
                  value={fromStation}
                  onChange={(e) => handleFromChange(e.target.value)}
                  placeholder="Enter origin (e.g. Dhaka)"
                  autoComplete="off"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                />
              </div>

              <div className="flex justify-center sm:pb-0.5">
                <motion.button
                  type="button"
                  onClick={handleSwapStations}
                  animate={{ rotate: swapCount * 180 }}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{
                    type: "spring",
                    stiffness: 320,
                    damping: 22,
                  }}
                  aria-label="Swap origin and destination stations"
                  title="Swap stations"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-emerald-800 shadow-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  <ArrowLeftRight aria-hidden="true" className="h-4 w-4" />
                </motion.button>
              </div>

              <div>
                <label
                  htmlFor="to-station"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <MapPin
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-700"
                  />
                  <span>To Station</span>
                </label>
                <input
                  id="to-station"
                  name="toStation"
                  type="text"
                  list={stationDatalistId}
                  value={toStation}
                  onChange={(e) => handleToChange(e.target.value)}
                  placeholder="Enter destination (e.g. Sylhet)"
                  autoComplete="off"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 transition-colors focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                />
              </div>
            </div>

            {/* Date of Journey */}
            <div className="md:col-span-2">
              <label
                htmlFor="journey-date"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <Calendar
                  aria-hidden="true"
                  className="h-4 w-4 text-emerald-700"
                />
                <span>Date of Journey</span>
              </label>
              <input
                id="journey-date"
                name="journeyDate"
                type="date"
                min={todayDate}
                value={journeyDate}
                suppressHydrationWarning
                onChange={(e) => {
                  setJourneyDate(e.target.value)
                  if (errorMessage) {
                    setErrorMessage(null)
                  }
                }}
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 tabular-nums transition-colors focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
              />
            </div>

            {/* Seat Class Filter */}
            <div className="md:col-span-2">
              <label
                htmlFor="seat-class"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Seat Class
              </label>
              <select
                id="seat-class"
                name="seatClass"
                value={seatClass}
                onChange={(e) =>
                  setSeatClass(e.target.value as SeatClassOption)
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 transition-colors focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
              >
                {SEAT_CLASS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Submit Button */}
            <div className="md:col-span-2">
              <motion.button
                type="submit"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <Search aria-hidden="true" className="h-4 w-4" />
                <span>Search Trains</span>
              </motion.button>
            </div>
          </div>

          {/* Animated Inline Validation Error */}
          <AnimatePresence>
            {errorMessage ? (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                />
                <span>{errorMessage}</span>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </form>
      </div>
    </MotionConfig>
  )
}
