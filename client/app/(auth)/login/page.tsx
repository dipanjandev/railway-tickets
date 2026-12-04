import { LoginForm } from "@/components/auth/LoginForm"
import { getQueryParam, resolveSafeCallbackUrl } from "@/lib/auth-redirect"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Sign In | RailSheba",
  description: "Sign in to your RailSheba account to view train details and book e-tickets.",
}

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// লগইন পেজ: URL-এ callbackUrl থাকলে নিরাপদভাবে যাচাই করে LoginForm-এ পাঠায়
export default async function LoginPage({
  searchParams,
}: Readonly<LoginPageProps>) {
  const resolvedParams = await searchParams
  const safeCallbackUrl = resolveSafeCallbackUrl(
    getQueryParam(resolvedParams, "callbackUrl"),
    "/"
  )

  return <LoginForm callbackUrl={safeCallbackUrl} />
}
