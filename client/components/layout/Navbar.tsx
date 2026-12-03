"use client"

import { Menu, TrainFront, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

interface NavLinkItem {
  label: string
  href: string
  matchPrefixes: string[]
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
    label: "Dashboard",
    href: "/dashboard",
    matchPrefixes: ["/dashboard", "/admin"],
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
            <TrainFront aria-hidden="true" className="h-6 w-6 text-white" />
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
          {isMobileOpen ? (
            <X aria-hidden="true" className="h-5 w-5" />
          ) : (
            <Menu aria-hidden="true" className="h-5 w-5" />
          )}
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
