"use client"

import { Footer } from "@/components/layout/Footer"
import { Navbar } from "@/components/layout/Navbar"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

interface SiteChromeProps {
  children: ReactNode
}

// ড্যাশবোর্ড রুটে (/dashboard/*) পাবলিক Navbar ও Footer লুকিয়ে ফুল-স্ক্রিন shadcn Sidebar লেআউট দেখানোর র‍্যাপার
export function SiteChrome({ children }: Readonly<SiteChromeProps>) {
  const pathname = usePathname() ?? "/"
  const isDashboardRoute =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/")

  if (isDashboardRoute) {
    return <>{children}</>
  }

  return (
    <>
      <Navbar />
      <div className="flex-1">{children}</div>
      <Footer />
    </>
  )
}
