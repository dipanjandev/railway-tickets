"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { signOut, useSession } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  TrainFront,
  X,
} from "lucide-react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"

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
    href: "/traininfo",
    matchPrefixes: ["/traininfo", "/search", "/trains"],
  },
  {
    label: "My Tickets",
    href: "/my-tickets",
    matchPrefixes: ["/my-tickets", "/checkout"],
  },
]

const DASHBOARD_LINK: NavLinkItem = {
  label: "Dashboard",
  href: "/dashboard",
  matchPrefixes: ["/dashboard", "/admin"],
}

// স্মুথ অ্যানিমেশনের জন্য কাস্টম ইজিং কার্ভ
const EASE_OUT_EXPO: readonly [number, number, number, number] = [
  0.22, 1, 0.36, 1,
]

// বর্তমান রুট সক্রিয় কি না তা যাচাই করার হেল্পার ফাংশন
function isRouteActive(pathname: string, item: NavLinkItem): boolean {
  if (item.href === "/") {
    return pathname === "/"
  }
  return item.matchPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

// প্রোফাইল পিকচার না থাকলে ইউজারের নামের প্রথম অক্ষর (capital letter) বের করার ফাংশন
function getUserInitial(name?: string | null, email?: string | null): string {
  const firstFromName = name?.trim().charAt(0)
  if (firstFromName) {
    return firstFromName.toUpperCase()
  }
  const firstFromEmail = email?.trim().charAt(0)
  if (firstFromEmail) {
    return firstFromEmail.toUpperCase()
  }
  return "U"
}

export function Navbar() {
  const pathname = usePathname() ?? "/"
  const router = useRouter()

  // Better Auth সেশন থেকে লগইন করা ইউজারের তথ্য ও লোডিং অবস্থা নেওয়া হচ্ছে
  const { data: session, isPending } = useSession()
  const currentUser = session?.user ?? null

  const [isMobileOpen, setIsMobileOpen] = useState<boolean>(false)
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false)

  // মোবাইল মেনু খোলা থাকলে Escape চাপলে মেনু বন্ধ করার লিসেনার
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

  // Signout বাটনে ক্লিক করলে সেশন শেষ করে shadcn toast দেখানোর ফাংশন
  async function handleSignOut(): Promise<void> {
    if (isSigningOut) {
      return
    }

    setIsSigningOut(true)

    try {
      const { error } = await signOut()

      if (error) {
        toast.add({
          title: "Sign out failed",
          description: error.message ?? "Could not sign out. Please try again.",
          type: "error",
        })
        return
      }

      setIsMobileOpen(false)
      toast.add({
        title: "Signed out",
        description: "You have been signed out safely.",
        type: "success",
      })
      router.push("/")
      router.refresh()
    } catch {
      toast.add({
        title: "Network error",
        description: "Unable to sign out right now. Please try again.",
        type: "error",
      })
    } finally {
      setIsSigningOut(false)
    }
  }

  const userInitial = getUserInitial(currentUser?.name, currentUser?.email)
  const isDashboardActive = isRouteActive(pathname, DASHBOARD_LINK)

  const authStateKey = isPending
    ? "loading"
    : currentUser
      ? "authenticated"
      : "guest"

  return (
    // reducedMotion="user" দিয়ে ইউজারের OS অ্যানিমেশন প্রেফারেন্স সম্মান করা হচ্ছে
    <MotionConfig reducedMotion="user">
      {/* হরাইজন্টাল অ্যানিমেশনের সময় যেন স্ক্রলবার না আসে তাই overflow-x-clip দেওয়া হয়েছে */}
      <header className="sticky top-0 z-50 overflow-x-clip border-b border-slate-200 bg-white/90 backdrop-blur-md">
        {/* ডেস্কটপে ৩-কলাম গ্রিড ব্যবহার করা হয়েছে যেন ডান পাশের অংশ বড়/ছোট হলেও মাঝখানের মেনু একদম স্থির থাকে */}
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] lg:px-8">
          {/* বাম পাশে ব্র্যান্ড লোগো ও নাম: বাম দিক থেকে স্লাইড হয়ে আসবে */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="md:justify-self-start"
          >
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
          </motion.div>

          {/* মাঝখানে ডেস্কটপ নেভিগেশন লিংকসমূহ: ওপর থেকে নিচে নেমে আসবে এবং সবসময় মাঝেই স্থির থাকবে */}
          <motion.nav
            aria-label="Main navigation"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="hidden items-center gap-1 whitespace-nowrap md:flex md:justify-self-center"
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
          </motion.nav>

          {/* ডান পাশে ইউজার প্রোফাইল + Dashboard + Signout অথবা Login/Register: শুধু এই অংশটি ডান থেকে বামে স্মুথভাবে এসে বসবে */}
          <div className="hidden items-center gap-3 md:flex md:justify-self-end">
            {/* এটা দিয়ে এনিমেশন স্পিড দেওয়া হচ্ছে। */}
            <AnimatePresence mode="wait" initial={true}>
              <motion.div
                key={authStateKey}
                initial={{ opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 14 }}
                transition={{
                  type: "spring",
                  stiffness: 200,
                  damping: 20,
                  mass: 0.2,
                }}
              >
                {isPending ? (
                  // সেশন লোড হওয়ার সময় হঠাৎ Login/Register ফ্ল্যাশ না দেখাতে স্কেলেটন রাখা হয়েছে
                  <Skeleton className="h-9 w-40 rounded-full" />
                ) : currentUser ? (
                  <div className="flex items-center gap-2.5">
                    {/* শুধুমাত্র লগইন থাকা অবস্থায় প্রোফাইলের পাশে আলাদা Dashboard বাটন দেখানো হচ্ছে */}
                    <Link
                      href={DASHBOARD_LINK.href}
                      aria-current={isDashboardActive ? "page" : undefined}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700",
                        isDashboardActive
                          ? "bg-emerald-800 text-white shadow-xs"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      )}
                    >
                      <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
                      <span>{DASHBOARD_LINK.label}</span>
                    </Link>

                    {/* প্রোফাইল পিকচার (ছবি থাকলে দেখাবে, নাহলে নামের প্রথম অক্ষর) এবং ইউজারের নাম */}
                    <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50/90 py-1 pr-3.5 pl-1.5">
                      <Avatar size="default">
                        <AvatarImage
                          src={currentUser.image ?? undefined}
                          alt={currentUser.name}
                        />
                        <AvatarFallback className="bg-emerald-800 text-xs font-bold text-white">
                          {userInitial}
                        </AvatarFallback>
                      </Avatar>
                      <span className="max-w-36 truncate text-sm font-semibold text-slate-800">
                        {currentUser.name}
                      </span>
                    </div>

                    {/* সাইন আউট বাটন */}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSigningOut ? (
                        <Loader2
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin"
                        />
                      ) : (
                        <LogOut aria-hidden="true" className="h-4 w-4" />
                      )}
                      <span>{isSigningOut ? "Signing out..." : "Signout"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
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
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* মোবাইল মেনু টগল বাটন */}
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

        {/* মোবাইল ড্রয়ার মেনু */}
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

            {/* মোবাইলেও লগইন অবস্থা অনুযায়ী প্রোফাইল + Signout অথবা Login/Register দেখানো হচ্ছে */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              {isPending ? (
                <Skeleton className="h-11 w-full rounded-xl" />
              ) : currentUser ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar size="default">
                        <AvatarImage
                          src={currentUser.image ?? undefined}
                          alt={currentUser.name}
                        />
                        <AvatarFallback className="bg-emerald-800 text-xs font-bold text-white">
                          {userInitial}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {currentUser.name}
                      </span>
                    </div>

                    {/* লগইন থাকা অবস্থায় প্রোফাইলের পাশে আলাদা Dashboard বাটন */}
                    <Link
                      href={DASHBOARD_LINK.href}
                      onClick={() => setIsMobileOpen(false)}
                      aria-current={isDashboardActive ? "page" : undefined}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                        isDashboardActive
                          ? "bg-emerald-800 text-white"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      )}
                    >
                      <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
                      <span>{DASHBOARD_LINK.label}</span>
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isSigningOut}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSigningOut ? (
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin"
                      />
                    ) : (
                      <LogOut aria-hidden="true" className="h-4 w-4" />
                    )}
                    <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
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
              )}
            </div>
          </div>
        ) : null}
      </header>
    </MotionConfig>
  )
}
