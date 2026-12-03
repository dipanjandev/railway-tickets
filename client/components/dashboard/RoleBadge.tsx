import { Badge } from "@/components/ui/badge"
import { getRoleDisplayMeta } from "@/lib/dashboard-nav"
import { cn } from "@/lib/utils"

interface RoleBadgeProps {
  role?: string | null
  className?: string
}

// ইউজার, অপারেটর ও অ্যাডমিন রোল ব্যাজ এক জায়গা থেকে রিইউজ করার কম্পোনেন্ট
export function RoleBadge({ role, className }: RoleBadgeProps) {
  const meta = getRoleDisplayMeta(role)

  return (
    <Badge
      variant="outline"
      className={cn(
        "font-semibold uppercase tracking-wide",
        meta.badgeClass,
        className
      )}
    >
      {meta.role}
    </Badge>
  )
}
