import { RegisterForm } from "@/components/auth/RegisterForm"
import { getQueryParam, resolveSafeCallbackUrl } from "@/lib/auth-redirect"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Register | RailSheba",
  description: "Create a RailSheba passenger account to book and manage e-tickets.",
}

interface RegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// রেজিস্ট্রেশন পেজ: লগইন থেকে এলে callbackUrl ধরে রাখে যাতে অ্যাকাউন্ট খুলেই আগের কাঙ্ক্ষিত পেজে ফেরা যায়
export default async function RegisterPage({
  searchParams,
}: Readonly<RegisterPageProps>) {
  const resolvedParams = await searchParams
  const safeCallbackUrl = resolveSafeCallbackUrl(
    getQueryParam(resolvedParams, "callbackUrl"),
    "/"
  )

  return <RegisterForm callbackUrl={safeCallbackUrl} />
}
