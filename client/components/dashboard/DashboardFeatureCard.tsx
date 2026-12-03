import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { ArrowRight } from "lucide-react"
import Link from "next/link"
import type { ComponentType } from "react"

interface DashboardFeatureCardProps {
  title: string
  description: string
  icon: ComponentType<{ className?: string }>
  iconWrapperClassName?: string
  footerTag?: string
  href?: string
  actionLabel?: string
}

// প্রতিটি রোলের ফিচার ও সাব-রাউটে যাওয়ার জন্য রিইউজেবল ফিচার কার্ড কম্পোনেন্ট
export function DashboardFeatureCard({
  title,
  description,
  icon: Icon,
  iconWrapperClassName = "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  footerTag,
  href,
  actionLabel,
}: DashboardFeatureCardProps) {
  return (
    <Card className="flex flex-col justify-between border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md">
      <CardHeader>
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl",
            iconWrapperClassName
          )}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <CardTitle className="mt-3 text-base font-semibold text-slate-900">
          {title}
        </CardTitle>
        <CardDescription className="text-sm leading-relaxed text-slate-600">
          {description}
        </CardDescription>
      </CardHeader>

      {footerTag || href ? (
        <CardContent className="flex items-center justify-between gap-2 pt-0">
          {footerTag ? (
            <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-700">
              {footerTag}
            </span>
          ) : (
            <span />
          )}

          {href && actionLabel ? (
            <Link
              href={href}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-700"
            >
              <span>{actionLabel}</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </CardContent>
      ) : null}
    </Card>
  )
}
