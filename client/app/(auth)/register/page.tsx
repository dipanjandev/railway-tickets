"use client"

import { Eye, EyeOff, Lock, Mail, Phone, TrainFront, User, UserPlus } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"

export default function RegisterPage() {
  // যাত্রীর ইনপুটগুলো (নাম, ইমেইল, ফোন, পাসওয়ার্ড) নিয়ন্ত্রণ করার জন্য স্টেট
  const [name, setName] = useState<string>("")
  const [email, setEmail] = useState<string>("")
  const [phone, setPhone] = useState<string>("")
  const [password, setPassword] = useState<string>("")
  const [confirmPassword, setConfirmPassword] = useState<string>("")

  // পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড দেখানো/লুকানোর (eye toggle) স্টেট
  const [showPassword, setShowPassword] = useState<boolean>(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false)

  // ফর্ম সাবমিট করলে পেজ রিলোড আটকে সব ইনপুট ভ্যালু কনসোলে দেখানোর ফাংশন
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    console.log("Register form submitted:", {
      name,
      email,
      phone,
      password,
      confirmPassword,
      passwordsMatch: password === confirmPassword,
    })
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-50 px-4 py-12 sm:px-6">
      {/* রেজিস্ট্রেশন কার্ডের মূল কন্টেইনার */}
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
              Create Passenger Account
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Register to book and manage your RailSheba e-tickets
            </p>
          </div>

          {/* রেজিস্ট্রেশন ফর্ম: সাবমিট করলে handleSubmit চলবে (পরবর্তীতে Better Auth API যুক্ত হবে) */}
          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            {/* পূর্ণ নাম ইনপুট: Users.name ফিল্ডের জন্য */}
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Full Name
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <User aria-hidden="true" className="h-4 w-4 text-slate-400" />
                </span>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dipanjan Roy"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3.5 pl-10 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                />
              </div>
            </div>

            {/* ইমেইল ইনপুট: লগইন ও ই-টিকিট পাঠানোর জন্য (Users.email) */}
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="passenger@example.com"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3.5 pl-10 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                />
              </div>
            </div>

            {/* মোবাইল নম্বর ইনপুট: যাত্রীর যোগাযোগ ও ভেরিফিকেশনের জন্য (Users.phone) */}
            <div>
              <label
                htmlFor="phone"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Phone Number
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <Phone aria-hidden="true" className="h-4 w-4 text-slate-400" />
                </span>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3.5 pl-10 text-sm text-slate-900 tabular-nums transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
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
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-11 pl-10 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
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

            {/* কনফার্ম পাসওয়ার্ড ইনপুট: ভুল টাইপ এড়াতে দ্বিতীয়বার যাচাইয়ের জন্য */}
            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Confirm Password
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <Lock aria-hidden="true" className="h-4 w-4 text-slate-400" />
                </span>
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-11 pl-10 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  aria-pressed={showConfirmPassword}
                  className="absolute inset-y-0 right-1.5 my-1 inline-flex w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  {showConfirmPassword ? (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* অ্যাকাউন্ট তৈরির মূল সাবমিট বাটন */}
            <button
              type="submit"
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              <span>Create Account</span>
            </button>
          </form>

          {/* আগে থেকে অ্যাকাউন্ট থাকলে লগইন পেজে যাওয়ার লিংক */}
          <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-emerald-800 transition-colors hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
