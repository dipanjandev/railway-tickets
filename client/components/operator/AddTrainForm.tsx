"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  TrainFront,
  Trash2,
} from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { ApiClientError, apiFetch } from "@/lib/api-client"
import { useSession } from "@/lib/auth-client"

// ট্রেনের ক্লাস ও সিট টাইপ (docs/RULES.md এবং docs/SCHEMA_AND_API.md অনুযায়ী)
type ClassType = "SHOVON_CHAIR" | "SNIGDHA" | "AC_B"
type SeatType = "WINDOW" | "AISLE" | "BERTH"

interface RouteStopFormItem {
  stationCode: string
  stationName: string
  stopOrder: number
  distanceFromOrigin: number
  departureTime: string
}

interface CoachFormItem {
  coachName: string
  classType: ClassType
  totalSeats: number
}

interface FareRuleFormItem {
  ratePerKm: number
  minimumFare: number
}

interface AddTrainFormState {
  trainNumber: string
  name: string
  fareConfig: Record<ClassType, FareRuleFormItem>
  routeStops: RouteStopFormItem[]
  coaches: CoachFormItem[]
}

// ব্যাকএন্ড POST /api/v1/trains-এ পাঠানোর জন্য টাইপ-সেফ রিকোয়েস্ট পেলোড
interface CreateTrainPayload {
  trainNumber: string
  name: string
  routeStops: Array<{
    stationCode: string
    stationName?: string
    stopOrder: number
    arrivalTimeOffsetMins: number | null
    departureTimeOffsetMins: number | null
    distanceFromOrigin: number
  }>
  coaches: Array<{
    coachName: string
    classType: ClassType
    totalSeats: number
    seats: Array<{
      seatNumber: string
      row: number
      col: number
      seatType: SeatType
    }>
  }>
  fareConfig: Record<ClassType, FareRuleFormItem>
}

// সার্ভার থেকে পাওয়া ট্রেন ডকুমেন্টের টাইপ
interface SavedTrainDto {
  _id: string
  trainNumber: string
  name: string
  routeStops: Array<{
    stationId: string
    stopOrder: number
    arrivalTimeOffsetMins: number | null
    departureTimeOffsetMins: number | null
    distanceFromOrigin: number
  }>
  coaches: Array<{
    coachName: string
    classType: ClassType
    totalSeats: number
  }>
  fareConfig: Record<ClassType, FareRuleFormItem>
  createdBy: string
  createdByRole?: "operator" | "admin"
  isActive: boolean
  createdAt: string
}

const CLASS_LABELS: ReadonlyArray<{ key: ClassType; label: string }> = [
  { key: "SHOVON_CHAIR", label: "SHOVON_CHAIR" },
  { key: "SNIGDHA", label: "SNIGDHA" },
  { key: "AC_B", label: "AC_B" },
]

const INITIAL_FORM_STATE: AddTrainFormState = {
  trainNumber: "",
  name: "",
  fareConfig: {
    SHOVON_CHAIR: { ratePerKm: 2.5, minimumFare: 50 },
    SNIGDHA: { ratePerKm: 4.5, minimumFare: 120 },
    AC_B: { ratePerKm: 6.5, minimumFare: 250 },
  },
  routeStops: [
    {
      stationCode: "DAC",
      stationName: "Dhaka",
      stopOrder: 1,
      distanceFromOrigin: 0,
      departureTime: "07:00",
    },
    {
      stationCode: "CGP",
      stationName: "Chattogram",
      stopOrder: 2,
      distanceFromOrigin: 320,
      departureTime: "12:15",
    },
  ],
  coaches: [
    {
      coachName: "KA",
      classType: "SHOVON_CHAIR",
      totalSeats: 60,
    },
  ],
}

// "HH:mm" ফরম্যাটের সময়কে মিনিটে রূপান্তর করার হেল্পার
function parseTimeToMinutes(timeStr: string): number | null {
  const parts = timeStr.split(":")
  if (parts.length !== 2) return null
  const hours = Number(parts[0])
  const mins = Number(parts[1])
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(mins) ||
    hours < 0 ||
    hours > 23 ||
    mins < 0 ||
    mins > 59
  ) {
    return null
  }
  return hours * 60 + mins
}

// রুট স্টপগুলোর সময় থেকে শুরু স্টেশনের সাপেক্ষে মিনিট অফসেট হিসাব করার হেল্পার
function computeRouteStopsPayload(
  stops: RouteStopFormItem[]
): CreateTrainPayload["routeStops"] {
  const sortedStops = [...stops].sort((a, b) => a.stopOrder - b.stopOrder)
  const originMins =
    parseTimeToMinutes(sortedStops[0]?.departureTime ?? "") ?? 0

  return sortedStops.map((stop, index) => {
    const currentMins = parseTimeToMinutes(stop.departureTime) ?? originMins
    let offsetMins = currentMins - originMins
    // রাত পেরিয়ে পরের দিনে পৌঁছালে ২৪ ঘণ্টা যোগ করা হচ্ছে
    if (index > 0 && offsetMins < 0) {
      offsetMins += 24 * 60
    }

    const isFirst = index === 0
    const isLast = index === sortedStops.length - 1
    const trimmedName = stop.stationName.trim()

    return {
      stationCode: stop.stationCode.trim().toUpperCase(),
      ...(trimmedName ? { stationName: trimmedName } : {}),
      stopOrder: stop.stopOrder,
      arrivalTimeOffsetMins: isFirst ? null : offsetMins,
      departureTimeOffsetMins: isLast ? null : isFirst ? 0 : offsetMins,
      distanceFromOrigin: stop.distanceFromOrigin,
    }
  })
}

// কোচের মোট সিট অনুযায়ী সিট ম্যাপ (row, col, seatType) তৈরি করার হেল্পার
function buildCoachSeats(
  coachName: string,
  classType: ClassType,
  totalSeats: number
): CreateTrainPayload["coaches"][number]["seats"] {
  const seatsPerRow = classType === "AC_B" ? 2 : 4
  const normalizedName = coachName.trim().toUpperCase()

  return Array.from({ length: totalSeats }, (_, idx) => {
    const seatIndex = idx + 1
    const row = Math.floor(idx / seatsPerRow) + 1
    const col = (idx % seatsPerRow) + 1
    const seatType: SeatType =
      classType === "AC_B"
        ? "BERTH"
        : col === 1 || col === seatsPerRow
          ? "WINDOW"
          : "AISLE"

    return {
      seatNumber: `${normalizedName}-${seatIndex}`,
      row,
      col,
      seatType,
    }
  })
}

// সাবমিট করার আগে ফর্ম ডাটার প্রাথমিক ভ্যালিডেশন
function validateTrainForm(formData: AddTrainFormState): string | null {
  if (!formData.trainNumber.trim()) {
    return "ট্রেন নম্বর (Train Number) দেওয়া বাধ্যতামূলক।"
  }
  if (!formData.name.trim()) {
    return "ট্রেনের নাম (Train Name) দেওয়া বাধ্যতামূলক।"
  }
  if (formData.routeStops.length < 2) {
    return "কমপক্ষে ২টি রুট স্টপ থাকতে হবে।"
  }

  const orderSet = new Set<number>()
  for (const stop of formData.routeStops) {
    if (!stop.stationCode.trim()) {
      return "প্রতিটি স্টপের Station Code দিতে হবে।"
    }
    if (!Number.isInteger(stop.stopOrder) || stop.stopOrder < 1) {
      return "Stop Order অবশ্যই ১ বা তার বড় পূর্ণসংখ্যা হতে হবে।"
    }
    if (orderSet.has(stop.stopOrder)) {
      return `ডুপ্লিকেট Stop Order (${stop.stopOrder}) অনুমোদিত নয়।`
    }
    orderSet.add(stop.stopOrder)

    if (stop.distanceFromOrigin < 0 || Number.isNaN(stop.distanceFromOrigin)) {
      return "দূরত্ব (Distance) ঋণাত্মক হতে পারবে না।"
    }
    if (parseTimeToMinutes(stop.departureTime) === null) {
      return `স্টপ ${stop.stopOrder}-এর জন্য সঠিক সময় (HH:mm) দিন।`
    }
  }

  if (formData.coaches.length < 1) {
    return "কমপক্ষে ১টি কোচ যোগ করতে হবে।"
  }

  const coachNames = new Set<string>()
  for (const coach of formData.coaches) {
    const normalizedCoach = coach.coachName.trim().toUpperCase()
    if (!normalizedCoach) {
      return "প্রতিটি কোচের নাম (Coach Name) দিতে হবে।"
    }
    if (coachNames.has(normalizedCoach)) {
      return `ডুপ্লিকেট কোচ নাম (${normalizedCoach}) অনুমোদিত নয়।`
    }
    coachNames.add(normalizedCoach)

    if (!Number.isInteger(coach.totalSeats) || coach.totalSeats < 1) {
      return `${normalizedCoach} কোচের আসন সংখ্যা কমপক্ষে ১ হতে হবে।`
    }
  }

  for (const { key } of CLASS_LABELS) {
    const rule = formData.fareConfig[key]
    if (
      Number.isNaN(rule.ratePerKm) ||
      rule.ratePerKm < 0 ||
      Number.isNaN(rule.minimumFare) ||
      rule.minimumFare < 0
    ) {
      return `${key} ক্লাসের ভাড়া ও ন্যূনতম ভাড়া সঠিক নয়।`
    }
  }

  return null
}

interface AddTrainFormProps {
  portalRole?: "operator" | "admin"
  currentUserId?: string
}

// অপারেটর ও অ্যাডমিনের জন্য নতুন ট্রেন যোগ এবং সংরক্ষিত ট্রেন দেখার কম্পোনেন্ট
export function AddTrainForm({
  portalRole = "operator",
  currentUserId,
}: AddTrainFormProps) {
  const { data: session } = useSession()
  const actorUserId = currentUserId ?? session?.user?.id ?? ""

  const [formData, setFormData] =
    useState<AddTrainFormState>(INITIAL_FORM_STATE)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [savedTrains, setSavedTrains] = useState<SavedTrainDto[]>([])
  const [isLoadingTrains, setIsLoadingTrains] = useState(true)

  // সার্ভার থেকে বিদ্যমান ট্রেনের তালিকা লোড করার ফাংশন (GET /api/v1/trains)
  const fetchTrains = useCallback(async () => {
    setIsLoadingTrains(true)
    try {
      const data = await apiFetch<SavedTrainDto[]>("/trains")
      setSavedTrains(data)
    } catch {
      // প্রাথমিক লোডে সার্ভার অফ থাকলে ইউজারকে ফর্ম ব্যবহারে বাধা না দিয়ে তালিকা খালি রাখা হচ্ছে
    } finally {
      setIsLoadingTrains(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    apiFetch<SavedTrainDto[]>("/trains")
      .then((data) => {
        if (active) {
          setSavedTrains(data)
        }
      })
      .catch(() => {
        // প্রাথমিক লোডে সার্ভার অফ থাকলে তালিকা খালি রাখা হচ্ছে
      })
      .finally(() => {
        if (active) {
          setIsLoadingTrains(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  // নতুন রুট স্টপ যোগ করার হ্যান্ডলার
  function handleAddStop() {
    setFormData((prev) => ({
      ...prev,
      routeStops: [
        ...prev.routeStops,
        {
          stationCode: "",
          stationName: "",
          stopOrder: prev.routeStops.length + 1,
          distanceFromOrigin: 0,
          departureTime: "",
        },
      ],
    }))
  }

  // নির্দিষ্ট রুট স্টপ মুছে ফেলার হ্যান্ডলার
  function handleRemoveStop(index: number) {
    setFormData((prev) => ({
      ...prev,
      routeStops: prev.routeStops
        .filter((_, idx) => idx !== index)
        .map((stop, idx) => ({ ...stop, stopOrder: idx + 1 })),
    }))
  }

  // রুট স্টপের ফিল্ড আপডেট করার হ্যান্ডলার
  function handleStopChange<K extends keyof RouteStopFormItem>(
    index: number,
    field: K,
    value: RouteStopFormItem[K]
  ) {
    setFormData((prev) => ({
      ...prev,
      routeStops: prev.routeStops.map((stop, idx) =>
        idx === index ? { ...stop, [field]: value } : stop
      ),
    }))
  }

  // নতুন কোচ যোগ করার হ্যান্ডলার
  function handleAddCoach() {
    setFormData((prev) => ({
      ...prev,
      coaches: [
        ...prev.coaches,
        {
          coachName: "",
          classType: "SHOVON_CHAIR",
          totalSeats: 60,
        },
      ],
    }))
  }

  // নির্দিষ্ট কোচ মুছে ফেলার হ্যান্ডলার
  function handleRemoveCoach(index: number) {
    setFormData((prev) => ({
      ...prev,
      coaches: prev.coaches.filter((_, idx) => idx !== index),
    }))
  }

  // কোচের ফিল্ড আপডেট করার হ্যান্ডলার
  function handleCoachChange<K extends keyof CoachFormItem>(
    index: number,
    field: K,
    value: CoachFormItem[K]
  ) {
    setFormData((prev) => ({
      ...prev,
      coaches: prev.coaches.map((coach, idx) =>
        idx === index ? { ...coach, [field]: value } : coach
      ),
    }))
  }

  // ভাড়া কনফিগারেশন আপডেট করার হ্যান্ডলার
  function handleFareChange(
    classType: ClassType,
    field: keyof FareRuleFormItem,
    value: number
  ) {
    setFormData((prev) => ({
      ...prev,
      fareConfig: {
        ...prev.fareConfig,
        [classType]: {
          ...prev.fareConfig[classType],
          [field]: value,
        },
      },
    }))
  }

  // ফর্ম সাবমিট হ্যান্ডলার: Express POST /api/v1/trains-এ পাঠিয়ে MongoDB-তে সংরক্ষণ করে
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)

    if (!actorUserId) {
      const authMsg = "লগইন সেশন পাওয়া যায়নি। দয়া করে আবার লগইন করে চেষ্টা করুন।"
      setSubmitError(authMsg)
      toast.add({
        title: "Authentication Required",
        description: authMsg,
        type: "error",
      })
      return
    }

    const validationError = validateTrainForm(formData)
    if (validationError) {
      setSubmitError(validationError)
      toast.add({
        title: "Validation Error",
        description: validationError,
        type: "error",
      })
      return
    }

    const payload: CreateTrainPayload = {
      trainNumber: formData.trainNumber.trim(),
      name: formData.name.trim(),
      routeStops: computeRouteStopsPayload(formData.routeStops),
      coaches: formData.coaches.map((coach) => {
        const normalizedName = coach.coachName.trim().toUpperCase()
        return {
          coachName: normalizedName,
          classType: coach.classType,
          totalSeats: coach.totalSeats,
          seats: buildCoachSeats(
            normalizedName,
            coach.classType,
            coach.totalSeats
          ),
        }
      }),
      fareConfig: formData.fareConfig,
    }

    setIsSubmitting(true)
    try {
      const createdTrain = await apiFetch<SavedTrainDto>("/trains", {
        method: "POST",
        headers: {
          "x-user-id": actorUserId,
        },
        body: JSON.stringify(payload),
      })

      setSavedTrains((prev) => [createdTrain, ...prev])
      setFormData(INITIAL_FORM_STATE)

      toast.add({
        title: "Train Saved Successfully",
        description: `${createdTrain.name} (#${createdTrain.trainNumber}) সার্ভারে সংরক্ষিত হয়েছে।`,
        type: "success",
      })
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : "সার্ভারে ট্রেন সংরক্ষণ করা যায়নি।"

      setSubmitError(message)
      toast.add({
        title: "Failed to Save Train",
        description: message,
        type: "error",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* হেডার কার্ড */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <TrainFront className="size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-xl">Add New Train</CardTitle>
                <Badge variant="secondary">{portalRole}</Badge>
              </div>
              <CardDescription className="mt-1">
                নতুন ট্রেন, রুট স্টপ, কোচ এবং প্রতিটি শ্রেণির ভাড়ার হার নির্ধারণ করে
                সার্ভারে সেভ করুন।
              </CardDescription>
            </div>
          </div>

          <Link
            href={
              portalRole === "admin"
                ? "/dashboard/admin"
                : "/dashboard/operator"
            }
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-2 size-4" />
            {portalRole === "admin" ? "Back to Admin" : "Back to Operator"}
          </Link>
        </CardHeader>
      </Card>

      {submitError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Unable to save train</AlertTitle>
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      {/* ট্রেন যোগ করার মূল ফর্ম */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ১. মৌলিক তথ্য ও ভাড়া কনফিগারেশন */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Train Details & Fare Config
            </CardTitle>
            <CardDescription>
              ট্রেনের নম্বর, নাম এবং প্রতিটি ক্লাসের কিলোমিটার প্রতি হার ও ন্যূনতম ভাড়া
              (BDT) দিন।
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="trainNumber">Train Number</Label>
                <Input
                  id="trainNumber"
                  placeholder="e.g. 702"
                  value={formData.trainNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      trainNumber: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="trainName">Train Name</Label>
                <Input
                  id="trainName"
                  placeholder="e.g. Suborno Express"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  required
                />
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-3">
              {CLASS_LABELS.map(({ key, label }) => (
                <div key={key} className="space-y-3 rounded-lg border p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{label}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`rate-${key}`} className="text-xs">
                        Rate (৳ / km)
                      </Label>
                      <Input
                        id={`rate-${key}`}
                        type="number"
                        min={0}
                        step="0.1"
                        value={formData.fareConfig[key].ratePerKm}
                        onChange={(e) =>
                          handleFareChange(
                            key,
                            "ratePerKm",
                            Number(e.target.value)
                          )
                        }
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`minfare-${key}`} className="text-xs">
                        Min Fare (৳)
                      </Label>
                      <Input
                        id={`minfare-${key}`}
                        type="number"
                        min={0}
                        step="1"
                        value={formData.fareConfig[key].minimumFare}
                        onChange={(e) =>
                          handleFareChange(
                            key,
                            "minimumFare",
                            Number(e.target.value)
                          )
                        }
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ২. রুট স্টপ তালিকা */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Route Stops</CardTitle>
              <CardDescription>
                স্টেশন কোড, নাম, স্টপ অর্ডার, দূরত্ব (km) এবং ছাড়ার সময় যোগ করুন।
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddStop}
            >
              <Plus className="mr-1.5 size-4" />
              Add Stop
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {formData.routeStops.map((stop, index) => (
              <div
                key={`stop-${index}`}
                className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-6"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`stop-code-${index}`}>Station Code</Label>
                  <Input
                    id={`stop-code-${index}`}
                    placeholder="DAC"
                    value={stop.stationCode}
                    onChange={(e) =>
                      handleStopChange(
                        index,
                        "stationCode",
                        e.target.value.toUpperCase()
                      )
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`stop-name-${index}`}>Station Name</Label>
                  <Input
                    id={`stop-name-${index}`}
                    placeholder="Dhaka"
                    value={stop.stationName}
                    onChange={(e) =>
                      handleStopChange(index, "stationName", e.target.value)
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`stop-order-${index}`}>Stop Order</Label>
                  <Input
                    id={`stop-order-${index}`}
                    type="number"
                    min={1}
                    value={stop.stopOrder}
                    onChange={(e) =>
                      handleStopChange(
                        index,
                        "stopOrder",
                        Number(e.target.value)
                      )
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`stop-dist-${index}`}>Distance (km)</Label>
                  <Input
                    id={`stop-dist-${index}`}
                    type="number"
                    min={0}
                    value={stop.distanceFromOrigin}
                    onChange={(e) =>
                      handleStopChange(
                        index,
                        "distanceFromOrigin",
                        Number(e.target.value)
                      )
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`stop-time-${index}`}>Time</Label>
                  <Input
                    id={`stop-time-${index}`}
                    type="time"
                    value={stop.departureTime}
                    onChange={(e) =>
                      handleStopChange(index, "departureTime", e.target.value)
                    }
                    required
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={formData.routeStops.length <= 2}
                    onClick={() => handleRemoveStop(index)}
                    aria-label="Remove stop"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* ৩. কোচ তালিকা */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Coaches</CardTitle>
              <CardDescription>
                প্রতিটি কোচের নাম, ক্লাস এবং মোট আসন সংখ্যা নির্ধারণ করুন (সিট ম্যাপ
                স্বয়ংক্রিয়ভাবে তৈরি হবে)।
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCoach}
            >
              <Plus className="mr-1.5 size-4" />
              Add Coach
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {formData.coaches.map((coach, index) => (
              <div
                key={`coach-${index}`}
                className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`coach-name-${index}`}>Coach Name</Label>
                  <Input
                    id={`coach-name-${index}`}
                    placeholder="KA"
                    value={coach.coachName}
                    onChange={(e) =>
                      handleCoachChange(
                        index,
                        "coachName",
                        e.target.value.toUpperCase()
                      )
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Class Type</Label>
                  <Select
                    value={coach.classType}
                    onValueChange={(value) => {
                      if (value) {
                        handleCoachChange(
                          index,
                          "classType",
                          value as ClassType
                        )
                      }
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select class" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SHOVON_CHAIR">SHOVON_CHAIR</SelectItem>
                      <SelectItem value="SNIGDHA">SNIGDHA</SelectItem>
                      <SelectItem value="AC_B">AC_B</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`coach-seats-${index}`}>Total Seats</Label>
                  <Input
                    id={`coach-seats-${index}`}
                    type="number"
                    min={1}
                    value={coach.totalSeats}
                    onChange={(e) =>
                      handleCoachChange(
                        index,
                        "totalSeats",
                        Number(e.target.value)
                      )
                    }
                    required
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={formData.coaches.length <= 1}
                    onClick={() => handleRemoveCoach(index)}
                    aria-label="Remove coach"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* সাবমিট বাটন */}
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => {
              setFormData(INITIAL_FORM_STATE)
              setSubmitError(null)
            }}
          >
            Reset Form
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Save className="mr-2 size-4" />
            )}
            {isSubmitting ? "Saving..." : "Save Train"}
          </Button>
        </div>
      </form>

      {/* ৪. সার্ভারে সংরক্ষিত ট্রেনগুলোর তালিকা */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Saved Trains on Server</CardTitle>
            <CardDescription>
              MongoDB-তে সংরক্ষিত ট্রেনগুলোর তালিকা ({savedTrains.length}টি)
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoadingTrains}
            onClick={() => void fetchTrains()}
          >
            <RefreshCw
              className={`mr-1.5 size-4 ${isLoadingTrains ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {isLoadingTrains ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>Loading trains from server...</span>
            </div>
          ) : savedTrains.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              এখনো কোনো ট্রেন যোগ করা হয়নি। উপরের ফর্ম থেকে প্রথম ট্রেনটি যোগ করুন।
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {savedTrains.map((train) => (
                <div
                  key={train._id}
                  className="flex items-start justify-between gap-3 rounded-lg border p-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{train.name}</span>
                      <Badge variant="outline">#{train.trainNumber}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {train.routeStops.length} stops • {train.coaches.length}{" "}
                      coaches
                      {train.createdByRole
                        ? ` • Added by ${train.createdByRole}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant={train.isActive ? "default" : "secondary"}>
                    <CheckCircle2 className="mr-1 size-3" />
                    {train.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
