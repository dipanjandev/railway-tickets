// URL query parameter থেকে একক স্ট্রিং মান নিরাপদভাবে বের করার হেল্পার
export function getQueryParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = params[key]
  if (typeof value === "string") {
    return value
  }
  return Array.isArray(value) ? value[0] : undefined
}

// লগইন বা রেজিস্ট্রেশনের পর শুধুমাত্র নিরাপদ অভ্যন্তরীণ রুটে রিডাইরেক্ট নিশ্চিত করার হেল্পার (Open Redirect প্রতিরোধ)
export function resolveSafeCallbackUrl(
  rawUrl: string | undefined | null,
  fallback = "/"
): string {
  const trimmed = rawUrl?.trim() ?? ""
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return fallback
  }

  try {
    const parsed = new URL(trimmed, "http://localhost")
    if (parsed.origin !== "http://localhost") {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

// শুধুমাত্র নিরাপদ অভ্যন্তরীণ সার্চ রাউটে (/search বা /traininfo) ফিরে যাওয়া নিশ্চিত করার হেল্পার
export function resolveSafeSearchReturnTo(
  rawReturnTo: string | undefined
): string {
  const safePath = resolveSafeCallbackUrl(rawReturnTo, "/traininfo")
  if (
    safePath === "/traininfo" ||
    safePath === "/search" ||
    safePath.startsWith("/traininfo?") ||
    safePath.startsWith("/search?")
  ) {
    return safePath
  }
  return "/traininfo"
}
