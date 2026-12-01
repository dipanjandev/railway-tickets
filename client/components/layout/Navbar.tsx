"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

interface NavLinkItem {
  label: string
  href: string
  matchPrefixes: string[]
  isAdmin?: boolean
}

const NAV_LINKS: readonly NavLinkItem[] = [
  {
    label: "Home",
    href: "/",
    matchPrefixes: ["/"],
  },
  {
    label: "Train Info",
    href: "/search",
    matchPrefixes: ["/search", "/trains"],
  },
  {
    label: "My Tickets",
    href: "/my-tickets",
    matchPrefixes: ["/my-tickets", "/checkout"],
  },
  {
    label: "Admin",
    href: "/admin/stations",
    matchPrefixes: ["/admin"],
    isAdmin: true,
  },
]

function isRouteActive(pathname: string, item: NavLinkItem): boolean {
  if (item.href === "/") {
    return pathname === "/"
  }
  return item.matchPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function TrainEmblemIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      fill="none"
      className="h-6 w-6 text-white"
    >
      <rect
        x="6"
        y="4"
        width="16"
        height="16"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M9.5 8.5h9a1 1 0 0 1 1 1v3.5H8.5V9.5a1 1 0 0 1 1-1Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="10.25" cy="16.25" r="1.25" fill="#FCD34D" />
      <circle cx="17.75" cy="16.25" r="1.25" fill="#FCD34D" />
      <path
        d="M10 20 7.5 24m10.5-4 2.5 4M8.5 22.5h11"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function AdminShieldIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path
        d="M10 2.5 4 5v4.6c0 3.7 2.55 6.95 6 7.9 3.45-.95 6-4.2 6-7.9V5l-6-2.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7.75 10.25 9.25 11.75 12.5 8.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function MenuToggleIcon({ isOpen }: { isOpen: boolean }) {
  if (isOpen) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-5 w-5"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6 6l12 12M18 6 6 18"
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
      strokeWidth="2"
      className="h-5 w-5"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 7h16M4 12h16M4 17h16"
      />
    </svg>
  )
}

export function Navbar() {
  const pathname = usePathname() ?? "/"
  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false)

  useEffect(() => {
    if (!isMobileOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setIsMobileOpen(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isMobileOpen])

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <Link
          href="/"
          className="group flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 shadow-sm ring-1 ring-emerald-900/10 transition-colors group-hover:bg-emerald-700">
            <TrainEmblemIcon />
          </span>
          <span className="flex flex-col">
            <span className="text-lg leading-none font-bold tracking-tight text-slate-900">
              RailSheba
            </span>
            <span className="mt-1 text-[10px] leading-none font-semibold tracking-[0.16em] text-emerald-700">
              EXPRESS TICKETS
            </span>
          </span>
        </Link>

        {/* Center Navigation (Desktop) */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((item) => {
            const active = isRouteActive(pathname, item)

            if (item.isAdmin) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700",
                    active
                      ? "bg-emerald-800 text-white shadow-xs"
                      : "border border-emerald-200/90 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80"
                  )}
                >
                  <AdminShieldIcon />
                  <span>{item.label}</span>
                </Link>
              )
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700",
                  active
                    ? "bg-emerald-50 font-semibold text-emerald-800"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )}
              >
                {item.label}
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3.5 -bottom-3.25 h-0.5 rounded-full bg-emerald-700"
                  />
                ) : null}
              </Link>
            )
          })}
        </nav>

        {/* Auth Actions (Desktop) */}
        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/login"
            className={cn(
              "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700",
              pathname === "/login"
                ? "bg-slate-100 font-semibold text-emerald-800"
                : "text-slate-700 hover:bg-slate-100/80 hover:text-emerald-800"
            )}
          >
            Login
          </Link>
          <Link
            href="/register"
            className="rounded-full bg-emerald-800 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Register
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setIsMobileOpen((prev) => !prev)}
          aria-label={
            isMobileOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={isMobileOpen}
          aria-controls="mobile-navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 md:hidden"
        >
          <MenuToggleIcon isOpen={isMobileOpen} />
        </button>
      </div>

      {/* Mobile Drawer */}
      {isMobileOpen ? (
        <div
          id="mobile-navigation"
          className="border-t border-slate-200 bg-white/95 px-4 pt-3 pb-5 backdrop-blur-md md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = isRouteActive(pathname, item)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-emerald-50 font-semibold text-emerald-800"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <span>{item.label}</span>
                  {item.isAdmin ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      <AdminShieldIcon />
                      <span>Portal</span>
                    </span>
                  ) : null}
                </Link>
              )
            })}
          </nav>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-4">
            <Link
              href="/login"
              onClick={() => setIsMobileOpen(false)}
              className="flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Login
            </Link>
            <Link
              href="/register"
              onClick={() => setIsMobileOpen(false)}
              className="flex items-center justify-center rounded-full bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
            >
              Register
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  )
}
