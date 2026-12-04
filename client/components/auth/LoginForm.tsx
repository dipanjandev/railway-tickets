"use client"

import { toast } from "@/components/ui/toast"
import { signIn } from "@/lib/auth-client"
import {
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
  TrainFront,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"

export interface LoginFormProps {
  callbackUrl: string
}

// লগইন ফর্ম: সফলভাবে লগইন হলে ইউজার আগে যে পেজে যেতে চাইছিলেন (callbackUrl) সেখানেই পাঠিয়ে দেয়
export function LoginForm({ callbackUrl }: Readonly<LoginFormProps>) {
  const router = useRouter()

  // লগইন স্টেট: ইমেইল, পাসওয়ার্ড, পাসওয়ার্ড দেখা/লুকানো এবং সাবমিশন লোডিং অবস্থা
  const [email, setEmail] = useState<string>("")
  const [password, setPassword] = useState<string>("")
  const [showPassword, setShowPassword] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

  const registerHref =
    callbackUrl !== "/"
      ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : "/register"

  // ফর্ম সাবমিট করলে Better Auth-এর signIn.email দিয়ে লগইন এবং shadcn toast দেখানোর ফাংশন
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault()

    const trimmedEmail = email.trim()

    // ইমেইল ও পাসওয়ার্ড খালি থাকলে সার্ভার কল না করেই এরর toast দেখানো হচ্ছে
    if (!trimmedEmail || !password) {
      toast.add({
        title: "Missing credentials",
        description: "Please enter both your email address and password.",
        type: "error",
      })
      return
    }

    setIsSubmitting(true)

    try {
      // Better Auth-এর signIn.email কল করে ইমেইল ও পাসওয়ার্ড যাচাই করা হচ্ছে
      const { data, error } = await signIn.email({
        email: trimmedEmail,
        password,
      })

      // ভুল ইমেইল বা পাসওয়ার্ড হলে সার্ভারের এরর মেসেজ toast-এ দেখানো হচ্ছে
      if (error) {
        toast.add({
          title: "Login failed",
          description:
            error.message ?? "Invalid email or password. Please try again.",
          type: "error",
        })
        return
      }

      // লগইন সফল হলে স্বাগতম toast দেখিয়ে ইউজার যে পেজে যেতে চাইছিলেন (callbackUrl) সেখানে নিয়ে যাওয়া হচ্ছে
      toast.add({
        title: "Login successful!",
        description: data?.user?.name
          ? `Welcome back, ${data.user.name}.`
          : "Welcome back to RailSheba.",
        type: "success",
      })

      router.push(callbackUrl)
      router.refresh()
    } catch {
      // নেটওয়ার্ক বা অপ্রত্যাশিত সার্ভার সমস্যা হলে এরর toast দেখানো হচ্ছে
      toast.add({
        title: "Something went wrong",
        description: "Unable to reach the server. Please try again.",
        type: "error",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-50 px-4 py-12 sm:px-6">
      {/* লগইন কার্ডের মূল কন্টেইনার */}
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60">
        {/* কার্ডের ওপরে RailSheba-এর ব্র্যান্ড কালারের অ্যাকসেন্ট লাইন */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-linear-to-r from-emerald-800 via-emerald-700 to-emerald-600"
        />

        <div className="p-7 sm:p-8">
          {/* কার্ডের হেডার: ট্রেনের আইকন, শিরোনাম ও সংক্ষিপ্ত নির্দেশনা */}
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-800 shadow-sm ring-1 ring-emerald-900/10">
              <TrainFront aria-hidden="true" className="h-6 w-6 text-white" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
              Welcome Back
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in to manage your RailSheba e-tickets
            </p>
          </div>

          {callbackUrl !== "/" ? (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900">
              <Info
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              />
              <span>
                Please sign in to continue to the requested train details page.
              </span>
            </div>
          ) : null}

          {/* লগইন ফর্ম: সাবমিট করলে handleSubmit চলবে */}
          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            {/* ইমেইল ইনপুট */}
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Email Address
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <Mail aria-hidden="true" className="h-4 w-4 text-slate-400" />
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isSubmitting}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="passenger@example.com"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3.5 pl-10 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            </div>

            {/* পাসওয়ার্ড ইনপুট: বক্সের ডান পাশে চোখের আইকন দিয়ে দেখা/লুকানো যাবে */}
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <Lock aria-hidden="true" className="h-4 w-4 text-slate-400" />
                </span>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-11 pl-10 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-1.5 my-1 inline-flex w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  {showPassword ? (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* লগইন সাবমিট বাটন (লোডিং অবস্থায় ডিজেবল ও স্পিনার দেখাবে) */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <LogIn aria-hidden="true" className="h-4 w-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          {/* নতুন ইউজার হলে রেজিস্ট্রেশন পেজে যাওয়ার লিংক (callbackUrl ধরে রেখে) */}
          <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            Don&apos;t have an account?{" "}
            <Link
              href={registerHref}
              className="font-semibold text-emerald-800 transition-colors hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Register
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
