"use client"

import { RoleBadge } from "@/components/dashboard/RoleBadge"
import { StatCard } from "@/components/dashboard/StatCard"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { apiFetch } from "@/lib/api-client"
import type { UserRole } from "@/lib/permissions"
import {
  AlertCircle,
  Headset,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  Users,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"

export interface AdminUserRecord {
  id: string
  name: string
  email: string
  emailVerified: boolean
  image: string | null
  phone: string | null
  role: UserRole
  createdAt: string
  updatedAt: string
}

type RoleFilterValue = "all" | UserRole

const ROLE_OPTIONS: ReadonlyArray<{
  value: UserRole
  label: string
}> = [
  { value: "user", label: "Passenger (user)" },
  { value: "operator", label: "Operator (operator)" },
  { value: "admin", label: "Admin (admin)" },
]

const ROLE_LABELS: Record<UserRole, string> = {
  user: "Passenger (user)",
  operator: "Operator (operator)",
  admin: "Admin (admin)",
}

const FILTER_TABS: ReadonlyArray<{
  value: RoleFilterValue
  label: string
}> = [
  { value: "all", label: "All Users" },
  { value: "user", label: "Passengers" },
  { value: "operator", label: "Operators" },
  { value: "admin", label: "Admins" },
]

function isUserRole(value: unknown): value is UserRole {
  return value === "user" || value === "operator" || value === "admin"
}

function formatJoinedDate(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return "—"
  }
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function getUserInitial(name: string, email: string): string {
  return (
    name.trim().charAt(0).toUpperCase() ||
    email.trim().charAt(0).toUpperCase() ||
    "U"
  )
}

// Express ব্যাকএন্ড (/api/v1/users) থেকে সব ইউজার লোড করে রোল পরিবর্তন করার অ্যাডমিন প্যানেল কম্পোনেন্ট
export function UserRolesManager() {
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState<string>("")
  const [roleFilter, setRoleFilter] = useState<RoleFilterValue>("all")
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState<number>(0)

  // পেজ লোড ও রিফ্রেশের সময় Express (/api/v1/users) থেকে ইউজার তালিকা লোড করা হচ্ছে
  useEffect(() => {
    let isMounted = true
    const showToastOnError = reloadNonce > 0

    apiFetch<AdminUserRecord[]>("/users")
      .then((data) => {
        if (!isMounted) {
          return
        }
        setUsers(data)
        setErrorMessage(null)
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return
        }
        const message =
          error instanceof Error
            ? error.message
            : "Could not connect to Express backend (/api/v1/users)."
        setErrorMessage(message)
        if (showToastOnError) {
          toast.add({
            title: "Failed to refresh users",
            description: message,
            type: "error",
          })
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [reloadNonce])

  // রিফ্রেশ বা ট্রাই এগেইন বাটনে ক্লিক করলে স্টেট রিসেট করে পুনরায় ইউজার তালিকা লোড করা হয়
  function handleRefreshUsers(): void {
    setIsLoading(true)
    setErrorMessage(null)
    setReloadNonce((prev) => prev + 1)
  }

  // সার্চ এবং রোল ফিল্টার অনুযায়ী টেবিলের রো ফিল্টার করা হচ্ছে
  const filteredUsers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()

    return users.filter((item) => {
      if (roleFilter !== "all" && item.role !== roleFilter) {
        return false
      }
      if (!query) {
        return true
      }
      const matchesName = item.name.toLowerCase().includes(query)
      const matchesEmail = item.email.toLowerCase().includes(query)
      const matchesPhone = (item.phone ?? "").toLowerCase().includes(query)
      return matchesName || matchesEmail || matchesPhone
    })
  }, [users, searchTerm, roleFilter])

  // মোট ইউজার এবং রোলভিত্তিক সংখ্যা হিসাব
  const roleStats = useMemo(() => {
    let adminCount = 0
    let operatorCount = 0
    let userCount = 0

    for (const item of users) {
      if (item.role === "admin") {
        adminCount += 1
      } else if (item.role === "operator") {
        operatorCount += 1
      } else {
        userCount += 1
      }
    }

    return {
      total: users.length,
      adminCount,
      operatorCount,
      userCount,
    }
  }, [users])

  // ইউজারের রোল ড্রপডাউন বদলালে Express PATCH /api/v1/users/:id/role কল করে আপডেট করা হয়
  async function handleRoleChange(
    targetUser: AdminUserRecord,
    nextRole: UserRole
  ): Promise<void> {
    if (targetUser.role === nextRole) {
      return
    }

    setUpdatingUserId(targetUser.id)

    try {
      const updated = await apiFetch<AdminUserRecord>(
        `/users/${targetUser.id}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ role: nextRole }),
        }
      )

      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )

      toast.add({
        title: "Role updated",
        description: `${updated.name} is now assigned the "${updated.role}" role.`,
        type: "success",
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not update user role."
      toast.add({
        title: "Role update failed",
        description: message,
        type: "error",
      })
    } finally {
      setUpdatingUserId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* রোলভিত্তিক সংক্ষিপ্ত স্ট্যাটাস কার্ড */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Accounts"
          value={roleStats.total}
          hint="All registered users in MongoDB"
          icon={Users}
        />
        <StatCard
          label="Admins"
          value={roleStats.adminCount}
          hint="Full system & role governance"
          icon={ShieldCheck}
        />
        <StatCard
          label="Operators"
          value={roleStats.operatorCount}
          hint="TTE QR scan & trip staff"
          icon={Headset}
          iconClassName="text-amber-600"
        />
        <StatCard
          label="Passengers"
          value={roleStats.userCount}
          hint="Standard ticket booking accounts"
          icon={User}
          iconClassName="text-slate-600"
        />
      </div>

      {/* ইউজার লিস্ট ও রোল অ্যাসাইনমেন্ট কার্ড */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">
                Registered Users List
              </CardTitle>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefreshUsers}
              disabled={isLoading}
              className="w-fit border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
            >
              <RefreshCw
                aria-hidden="true"
                className={isLoading ? "h-4 w-4 animate-spin" : "h-4 w-4"}
              />
              <span>Refresh List</span>
            </Button>
          </div>

          {/* সার্চ ইনপুট এবং রোল ফিল্টার বাটন */}
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, email, or phone..."
                className="h-9 border-slate-200 bg-slate-50/70 pl-9 text-sm focus-visible:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {FILTER_TABS.map((tab) => {
                const isSelected = roleFilter === tab.value
                return (
                  <Button
                    key={tab.value}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    onClick={() => setRoleFilter(tab.value)}
                    className={
                      isSelected
                        ? "bg-emerald-800 text-white hover:bg-emerald-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
                    }
                  >
                    {tab.label}
                  </Button>
                )
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* লোডিং স্টেট: স্কেলেটন রো */}
          {isLoading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-3"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                  <Skeleton className="h-8 w-36 rounded-lg" />
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            /* ব্যাকএন্ড অফলাইন বা ফেচ এরর স্টেট */
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <AlertCircle aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                Unable to load users from backend
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                {errorMessage}. Make sure the Express backend server is running
                on port 5000.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={handleRefreshUsers}
                className="mt-4 bg-emerald-800 text-white hover:bg-emerald-700"
              >
                Try Again
              </Button>
            </div>
          ) : filteredUsers.length === 0 ? (
            /* খালি রেজাল্ট স্টেট */
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No matching users found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {users.length === 0
                  ? "No registered accounts exist in MongoDB yet."
                  : "Try clearing your search or switching the role filter."}
              </p>
            </div>
          ) : (
            /* ইউজার টেবিল */
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                  <TableHead className="pl-6 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    User
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Phone
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Current Role
                  </TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Joined
                  </TableHead>
                  <TableHead className="pr-6 text-right text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Assign Role
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((account) => {
                  const isUpdating = updatingUserId === account.id

                  return (
                    <TableRow
                      key={account.id}
                      className="border-slate-100 hover:bg-emerald-50/30"
                    >
                      <TableCell className="py-3.5 pl-6">
                        <div className="flex items-center gap-3">
                          <Avatar size="default">
                            <AvatarImage
                              src={account.image ?? undefined}
                              alt={account.name}
                            />
                            <AvatarFallback className="bg-emerald-800 text-xs font-bold text-white">
                              {getUserInitial(account.name, account.email)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {account.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {account.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-sm text-slate-700 tabular-nums">
                        {account.phone ?? "—"}
                      </TableCell>

                      <TableCell>
                        <RoleBadge role={account.role} />
                      </TableCell>

                      <TableCell className="text-xs text-slate-600">
                        {formatJoinedDate(account.createdAt)}
                      </TableCell>

                      <TableCell className="pr-6 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isUpdating ? (
                            <Loader2
                              aria-label="Updating role"
                              className="h-4 w-4 animate-spin text-emerald-700"
                            />
                          ) : null}
                          <Select
                            value={account.role}
                            disabled={isUpdating}
                            onValueChange={(nextValue) => {
                              if (isUserRole(nextValue)) {
                                void handleRoleChange(account, nextValue)
                              }
                            }}
                          >
                            <SelectTrigger
                              aria-label={`Change role for ${account.name}`}
                              className="h-8 w-44 border-slate-200 bg-white text-xs font-medium text-slate-800"
                            >
                              <SelectValue>
                                {ROLE_LABELS[account.role]}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent align="end">
                              {ROLE_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
