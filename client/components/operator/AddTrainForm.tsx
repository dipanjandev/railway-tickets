"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Plus, Save, Trash2, TrainFront } from "lucide-react"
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

// ট্রেনের ক্লাস টাইপ (docs/RULES.md অনুযায়ী)
type ClassType = "SHOVON_CHAIR" | "SNIGDHA" | "AC_B"

interface RouteStopFormItem {
  stationCode: string
  stopOrder: number
  distanceFromOrigin: number
  departureTime: string
}

interface CoachFormItem {
  coachCode: string
  classType: ClassType
  totalSeats: number
}

interface AddTrainFormState {
  trainNumber: string
  name: string
  fareConfig: {
    SHOVON_CHAIR: number
    SNIGDHA: number
    AC_B: number
  }
  routeStops: RouteStopFormItem[]
  coaches: CoachFormItem[]
}

const INITIAL_FORM_STATE: AddTrainFormState = {
  trainNumber: "",
  name: "",
  fareConfig: {
    SHOVON_CHAIR: 2.5,
    SNIGDHA: 4.5,
    AC_B: 6.5,
  },
  routeStops: [
    {
      stationCode: "DAC",
      stopOrder: 1,
      distanceFromOrigin: 0,
      departureTime: "07:00",
    },
    {
      stationCode: "CGP",
      stopOrder: 2,
      distanceFromOrigin: 320,
      departureTime: "12:15",
    },
  ],
  coaches: [
    {
      coachCode: "KA",
      classType: "SHOVON_CHAIR",
      totalSeats: 60,
    },
  ],
}

// অপারেটরের জন্য নতুন ট্রেন যোগ করার ফর্ম কম্পোনেন্ট
export function AddTrainForm() {
  const [formData, setFormData] = useState<AddTrainFormState>(INITIAL_FORM_STATE)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // নতুন রুট স্টপ যোগ করার হ্যান্ডলার
  function handleAddStop() {
    setFormData((prev) => ({
      ...prev,
      routeStops: [
        ...prev.routeStops,
        {
          stationCode: "",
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
          coachCode: "",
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

  // ফর্ম সাবমিট হ্যান্ডলার (ডাটাবেজ কল ও API সাবমিট পরে যুক্ত করা হবে)
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      // TODO: এখানে ফর্ম ডাটা ভ্যালিডেশন (Zod) এবং ব্যাকএন্ড API (যেমন: POST /api/v1/trains) কল করে ডাটাবেজে সেভ করুন।
      // TODO: সফলভাবে সেভ হলে ফর্ম রিসেট করুন অথবা ট্রেন লিস্ট আপডেট করুন।

      toast.add({
        title: "Form Ready (TODO)",
        description: "ডাটাবেজ সাবমিট ফাংশনালিটি এখনো যুক্ত করা হয়নি।",
        type: "info",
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
                <Badge variant="secondary">operator</Badge>
              </div>
              <CardDescription className="mt-1">
                নতুন ট্রেন, রুট স্টপ, কোচ এবং কিলোমিটার প্রতি ভাড়া নির্ধারণ করুন।
              </CardDescription>
            </div>
          </div>

          <Link
            href="/dashboard/operator"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-2 size-4" />
            Back to Operator
          </Link>
        </CardHeader>
      </Card>

      {/* ট্রেন যোগ করার মূল ফর্ম */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ১. মৌলিক তথ্য ও ভাড়া কনফিগারেশন */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Train Details & Fare Config</CardTitle>
            <CardDescription>
              ট্রেনের নম্বর, নাম এবং প্রতিটি ক্লাসের কিলোমিটার প্রতি ভাড়া (BDT/km) দিন।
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

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="fareShovon">SHOVON_CHAIR (৳ / km)</Label>
                <Input
                  id="fareShovon"
                  type="number"
                  min={0}
                  step="0.1"
                  value={formData.fareConfig.SHOVON_CHAIR}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      fareConfig: {
                        ...prev.fareConfig,
                        SHOVON_CHAIR: Number(e.target.value),
                      },
                    }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fareSnigdha">SNIGDHA (৳ / km)</Label>
                <Input
                  id="fareSnigdha"
                  type="number"
                  min={0}
                  step="0.1"
                  value={formData.fareConfig.SNIGDHA}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      fareConfig: {
                        ...prev.fareConfig,
                        SNIGDHA: Number(e.target.value),
                      },
                    }))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fareAcb">AC_B (৳ / km)</Label>
                <Input
                  id="fareAcb"
                  type="number"
                  min={0}
                  step="0.1"
                  value={formData.fareConfig.AC_B}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      fareConfig: {
                        ...prev.fareConfig,
                        AC_B: Number(e.target.value),
                      },
                    }))
                  }
                  required
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ২. রুট স্টপ তালিকা */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Route Stops</CardTitle>
              <CardDescription>
                স্টেশন কোড, স্টপ অর্ডার, দূরত্ব (km) এবং ছাড়ার সময় যোগ করুন।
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
                className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-5"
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
                  <Label htmlFor={`stop-time-${index}`}>Departure</Label>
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
                প্রতিটি কোচের কোড, ক্লাস এবং মোট আসন সংখ্যা নির্ধারণ করুন।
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
                  <Label htmlFor={`coach-code-${index}`}>Coach Code</Label>
                  <Input
                    id={`coach-code-${index}`}
                    placeholder="KA"
                    value={coach.coachCode}
                    onChange={(e) =>
                      handleCoachChange(
                        index,
                        "coachCode",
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
                    onValueChange={(value) =>
                      handleCoachChange(index, "classType", value as ClassType)
                    }
                  >
                    <SelectTrigger>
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
            onClick={() => setFormData(INITIAL_FORM_STATE)}
          >
            Reset Form
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            <Save className="mr-2 size-4" />
            {isSubmitting ? "Saving..." : "Save Train"}
          </Button>
        </div>
      </form>
    </div>
  )
}
