"use client"

import { SearchForm } from "@/components/search/SearchForm"
import { Lock, QrCode, ShieldCheck } from "lucide-react"
import { MotionConfig, motion } from "motion/react"
import Image from "next/image"

interface TrustHighlight {
  title: string
  subtitle: string
  icon: "lock" | "shield" | "qr"
}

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

export function HeroBanner() {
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
            className="mt-9"
          >
            <SearchForm />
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
                  {item.icon === "lock" ? (
                    <Lock
                      aria-hidden="true"
                      className="h-5 w-5 text-amber-300"
                    />
                  ) : item.icon === "shield" ? (
                    <ShieldCheck
                      aria-hidden="true"
                      className="h-5 w-5 text-amber-300"
                    />
                  ) : (
                    <QrCode
                      aria-hidden="true"
                      className="h-5 w-5 text-amber-300"
                    />
                  )}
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
