import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { ComponentType } from "react"

interface StatCardProps {
  label: string
  value: string | number
  hint: string
  icon: ComponentType<{ className?: string }>
  iconClassName?: string
}

// ড্যাশবোর্ডের মেট্রিক বা সংখ্যা দেখানোর জন্য রিইউজেবল স্ট্যাটাস কার্ড কম্পোনেন্ট
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  iconClassName = "text-emerald-700",
}: StatCardProps) {
  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <Icon aria-hidden="true" className={cn("h-4 w-4", iconClassName)} />
          <span>{label}</span>
        </CardDescription>
        <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-slate-500">{hint}</CardContent>
    </Card>
  )
}
