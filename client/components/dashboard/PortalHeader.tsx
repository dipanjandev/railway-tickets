import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { ComponentType, ReactNode } from "react"

interface PortalHeaderProps {
  title: string
  description: string
  badgeText: string
  badgeClassName?: string
  icon: ComponentType<{ className?: string }>
  iconBgClassName?: string
  action?: ReactNode
}

// সব ড্যাশবোর্ড ও সাব-পেজের ওপরে ব্যবহারের জন্য রিইউজেবল পোর্টাল হেডার কম্পোনেন্ট
export function PortalHeader({
  title,
  description,
  badgeText,
  badgeClassName,
  icon: Icon,
  iconBgClassName = "bg-emerald-800 text-white",
  action,
}: PortalHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs",
            iconBgClassName
          )}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            <Badge variant="outline" className={badgeClassName}>
              {badgeText}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
      </div>

      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
