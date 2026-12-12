import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { PaymentStatus } from "@/types/payment"
import {
  Ban,
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
  type LucideIcon,
} from "lucide-react"

interface PaymentStatusBadgeProps {
  status: PaymentStatus
  className?: string
}

interface StatusBadgeStyle {
  label: string
  badgeClass: string
  icon: LucideIcon
}

// প্রতিটি পেমেন্ট স্ট্যাটাসের জন্য আলাদা রঙ ও আইকন কনফিগারেশন (টেবিল ও ডিটেইলস ভিউতে রিইউজেবল)
const PAYMENT_STATUS_META: Record<PaymentStatus, StatusBadgeStyle> = {
  PAID: {
    label: "PAID",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: CheckCircle2,
  },
  INITIATED: {
    label: "INITIATED",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
  },
  FAILED: {
    label: "FAILED",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
    icon: XCircle,
  },
  CANCELLED: {
    label: "CANCELLED",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
    icon: Ban,
  },
  REFUNDED: {
    label: "REFUNDED",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
    icon: RotateCcw,
  },
}

// পেমেন্ট স্ট্যাটাস সুন্দর ব্যাজ আকারে দেখানোর রিইউজেবল কম্পোনেন্ট
export function PaymentStatusBadge({
  status,
  className,
}: PaymentStatusBadgeProps) {
  const meta = PAYMENT_STATUS_META[status]
  const Icon = meta.icon

  return (
    <Badge
      variant="outline"
      className={cn("gap-1 font-semibold", meta.badgeClass, className)}
    >
      <Icon aria-hidden="true" className="h-3 w-3" />
      <span>{meta.label}</span>
    </Badge>
  )
}
