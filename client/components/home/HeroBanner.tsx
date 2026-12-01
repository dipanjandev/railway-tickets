"use client"

import { AnimatePresence, MotionConfig, motion } from "motion/react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"

type SeatClassOption = "ALL" | "SHOVON_CHAIR" | "SNIGDHA" | "AC_B"

interface StationOption {
  code: string
  name: string
}

interface ClassSelectOption {
  value: SeatClassOption
  label: string
}

interface TrustHighlight {
  title: string
  subtitle: string
  icon: "lock" | "shield" | "qr"
}

const SAMPLE_STATIONS: readonly StationOption[] = [
  { code: "DAC", name: "Dhaka" },
  { code: "BHB", name: "Bhairab" },
  { code: "SYL", name: "Sylhet" },
  { code: "CTG", name: "Chattogram" },
  { code: "RAJ", name: "Rajshahi" },
]

const SEAT_CLASS_OPTIONS: readonly ClassSelectOption[] = [
  { value: "ALL", label: "All Classes" },
  { value: "SHOVON_CHAIR", label: "SHOVON_CHAIR — Shovon Chair" },
  { value: "SNIGDHA", label: "SNIGDHA — AC Chair" },
  { value: "AC_B", label: "AC_B — AC Berth" },
]

const TRUST_HIGHLIGHTS: readonly TrustHighlight[] = [
  {
    title: "5-Min Atomic Seat Lock",
    subtitle: "Zero double-booking during checkout",
    icon: "lock",
  },
  {
    title: "SSLCommerz Verified Payment",
    subtitle: "Server-validated BDT fare security",
    icon: "shield",
  },
  {
    title: "Instant QR Boarding Pass",
    subtitle: "PNR & scannable digital e-ticket",
    icon: "qr",
  },
]

const EASE_OUT_EXPO: readonly [number, number, number, number] = [
  0.22, 1, 0.36, 1,
]

function getTodayLocalDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function SwapIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      className="h-4 w-4"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 7h11m0 0-3-3m3 3-3 3M17 17H6m0 0 3-3m-3 3 3 3"
      />
    </svg>
  )
}

function StationPinIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-4 w-4 text-emerald-700"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 17.5s5.5-4.35 5.5-9a5.5 5.5 0 1 0-11 0c0 4.65 5.5 9 5.5 9Z"
      />
      <circle cx="10" cy="8.5" r="1.75" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-4 w-4 text-emerald-700"
    >
      <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
      <path strokeLinecap="round" d="M6.5 2.75v2.5m7-2.5v2.5M3 8.25h14" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className="h-4 w-4"
    >
      <circle cx="8.75" cy="8.75" r="5.25" />
      <path strokeLinecap="round" d="m12.75 12.75 4 4" />
    </svg>
  )
}

function AlertCircleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className="h-4 w-4 shrink-0"
    >
      <circle cx="10" cy="10" r="7.5" />
      <path strokeLinecap="round" d="M10 6.5v4m0 3h.01" />
    </svg>
  )
}

function TrustHighlightIcon({ icon }: { icon: TrustHighlight["icon"] }) {
  if (icon === "lock") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-5 w-5 text-amber-300"
      >
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path strokeLinecap="round" d="M8 11V8a4 4 0 1 1 8 0v3" />
        <circle cx="12" cy="15.5" r="1" fill="currentColor" />
      </svg>
    )
  }

  if (icon === "shield") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-5 w-5 text-amber-300"
      >
        <path
          strokeLinejoin="round"
          d="M12 3 5 6v5.5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6l-7-3Z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="m9.25 12.25 1.85 1.85 3.65-3.85"
        />
      </svg>
    )
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className="h-5 w-5 text-amber-300"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 2h2m4-2v6h-6v-2"
      />
    </svg>
  )
}

export function HeroBanner() {
  const router = useRouter()
  const [todayDate] = useState<string>(() => getTodayLocalDate())
  const [fromStation, setFromStation] = useState<string>("DAC")
  const [toStation, setToStation] = useState<string>("SYL")
  const [journeyDate, setJourneyDate] = useState<string>(() =>
    getTodayLocalDate()
  )
  const [seatClass, setSeatClass] = useState<SeatClassOption>("ALL")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [swapCount, setSwapCount] = useState<number>(0)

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

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()

    if (!fromStation || !toStation) {
      setErrorMessage("Please select both origin and destination stations.")
      return
    }

    if (fromStation === toStation) {
      setErrorMessage(
        "Origin and destination stations cannot be the same. Choose a different route."
      )
      return
    }

    if (!journeyDate) {
      setErrorMessage("Please choose a valid journey date.")
      return
    }

    setErrorMessage(null)

    const query = new URLSearchParams({
      from: fromStation,
      to: toStation,
      date: journeyDate,
      class: seatClass,
    })

    router.push(`/search?${query.toString()}`)
  }

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="hero-heading"
        className="relative overflow-hidden bg-linear-to-br from-emerald-950 via-emerald-900 to-emerald-800 pt-10 pb-14 text-white sm:pt-14 sm:pb-20"
      >
        {/* Subtle Geometric Rail-Track Grid Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Split Hero Row: Editorial Copy + Scenic Express Train Visual */}
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
              className="lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/60 px-3.5 py-1.5 text-xs font-medium text-emerald-100 backdrop-blur-xs">
                <span className="relative flex h-2 w-2">
                  <motion.span
                    animate={{ scale: [1, 1.8, 1], opacity: [0.75, 0, 0.75] }}
                    transition={{
                      duration: 2.2,
                      repeat: Number.POSITIVE_INFINITY,
                      ease: "easeInOut",
                    }}
                    className="absolute inline-flex h-full w-full rounded-full bg-amber-300"
                  />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-300" />
                </span>
                <span>Instant E-Tickets • Live Segment Seat Map</span>
              </div>

              <h1
                id="hero-heading"
                className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.1]"
              >
                Seamless Intercity Rail Journeys Across Bangladesh
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
                Check real-time segment availability across coaches, lock up to
                4 seats safely for 5 minutes, and receive your QR boarding pass
                in seconds.
              </p>
            </motion.div>

            {/* Right Visual Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.1,
                ease: EASE_OUT_EXPO,
              }}
              className="lg:col-span-6"
            >
              <div className="group relative overflow-hidden rounded-2xl border border-white/20 bg-emerald-950/60 shadow-2xl">
                <div className="relative aspect-16/10 w-full overflow-hidden">
                  <Image
                    src="/images/hero-train.jpg"
                    alt="Bangladesh Railway intercity express train crossing a steel bridge over a misty river at dawn"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-emerald-950/90 via-emerald-950/25 to-transparent"
                  />
                </div>

                {/* Live Segment Route Strip Overlay */}
                <div className="absolute inset-x-3 bottom-3 rounded-xl border border-white/15 bg-emerald-950/80 px-4 py-3 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-amber-300">
                      709 • Parabat Express
                    </span>
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200 ring-1 ring-emerald-400/30">
                      Segment Lock Ready
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2 text-xs font-medium text-white">
                    <span className="shrink-0">Dhaka (DAC)</span>
                    <div className="relative flex flex-1 items-center">
                      <span className="h-2 w-2 rounded-full bg-amber-300" />
                      <div className="relative mx-1 h-0.5 flex-1 overflow-hidden bg-emerald-500/40">
                        <motion.span
                          aria-hidden="true"
                          animate={{ x: ["-100%", "220%"] }}
                          transition={{
                            duration: 2.8,
                            repeat: Number.POSITIVE_INFINITY,
                            ease: "easeInOut",
                          }}
                          className="absolute inset-y-0 w-1/3 rounded-full bg-linear-to-r from-transparent via-amber-300 to-transparent"
                        />
                      </div>
                      <span className="h-2 w-2 rounded-full bg-emerald-300" />
                      <div className="relative mx-1 h-0.5 flex-1 bg-emerald-500/40" />
                      <span className="h-2 w-2 rounded-full bg-white" />
                    </div>
                    <span className="shrink-0">Sylhet (SYL)</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Floating Search Card */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: EASE_OUT_EXPO }}
            className="mt-9 rounded-2xl border border-slate-200/80 bg-white p-5 text-slate-900 shadow-2xl sm:p-7"
          >
            <form onSubmit={handleSubmit} noValidate>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
                {/* From + Swap + To Station Group */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end md:col-span-6">
                  <div>
                    <label
                      htmlFor="from-station"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    >
                      <StationPinIcon />
                      <span>From Station</span>
                    </label>
                    <select
                      id="from-station"
                      name="fromStation"
                      value={fromStation}
                      onChange={(e) => handleFromChange(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 transition-colors focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                    >
                      {SAMPLE_STATIONS.map((station) => (
                        <option key={station.code} value={station.code}>
                          {station.name} ({station.code})
                        </option>
                      ))}
                    </select>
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
                      <SwapIcon />
                    </motion.button>
                  </div>

                  <div>
                    <label
                      htmlFor="to-station"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    >
                      <StationPinIcon />
                      <span>To Station</span>
                    </label>
                    <select
                      id="to-station"
                      name="toStation"
                      value={toStation}
                      onChange={(e) => handleToChange(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-medium text-slate-900 transition-colors focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                    >
                      {SAMPLE_STATIONS.map((station) => (
                        <option key={station.code} value={station.code}>
                          {station.name} ({station.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Date of Journey */}
                <div className="md:col-span-2">
                  <label
                    htmlFor="journey-date"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                  >
                    <CalendarIcon />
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
                    <SearchIcon />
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
                    <AlertCircleIcon />
                    <span>{errorMessage}</span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </form>
          </motion.div>

          {/* Trust Strip */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.28, ease: EASE_OUT_EXPO }}
            className="mx-auto mt-7 grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-3"
          >
            {TRUST_HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-xl border border-emerald-700/60 bg-emerald-950/35 px-4 py-3 backdrop-blur-xs transition-colors hover:border-emerald-500/70"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-900/90 ring-1 ring-emerald-600/40">
                  <TrustHighlightIcon icon={item.icon} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-emerald-100/80">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  )
}
