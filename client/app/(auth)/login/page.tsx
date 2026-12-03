"use client"

import { Eye, EyeOff, Lock, LogIn, Mail, TrainFront } from "lucide-react"
import Link from "next/link"
import { type FormEvent, useState } from "react"

export default function LoginPage() {
  // লগইন স্টেট: ইমেইল, পাসওয়ার্ড এবং পাসওয়ার্ড দেখানো/লুকানোর অবস্থা
  const [email, setEmail] = useState<string>("")
  const [password, setPassword] = useState<string>("")
  const [showPassword, setShowPassword] = useState<boolean>(false)

  // ফর্ম সাবমিট করলে পেজ রিলোড আটকে ইনপুট ভ্যালু কনসোলে দেখানোর ফাংশন
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    console.log("Login form submitted:", { email, password })
  }

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60">
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-linear-to-r from-emerald-800 via-emerald-700 to-emerald-600"
        />

        <div className="p-7 sm:p-8">
          {/* Card Header */}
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

          {/* লগইন ফর্ম: সাবমিট করলে handleSubmit চলবে */}
          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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

            <button
              type="submit"
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <LogIn aria-hidden="true" className="h-4 w-4" />
              <span>Sign In</span>
            </button>
          </form>

          {/* Card Footer */}
          <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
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
