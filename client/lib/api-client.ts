// Express ব্যাকএন্ডের (/api/v1) সাথে যোগাযোগের জন্য রিইউজেবল টাইপ-সেফ API ক্লায়েন্ট

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1"

export interface ApiSuccessResponse<T> {
  success: true
  data: T
}

export interface ApiErrorPayload {
  code?: string
  message: string
  details?: unknown
}

export interface ApiErrorResponse {
  success: false
  error: ApiErrorPayload
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = "ApiClientError"
    this.status = status
    this.code = code
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  const headers = new Headers(options.headers)

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...options,
    headers,
    credentials: "include",
  })

  const payload = (await response.json().catch(() => null)) as
    ApiSuccessResponse<T> | ApiErrorResponse | null

  if (!response.ok || !payload || !payload.success) {
    const errorInfo = payload && !payload.success ? payload.error : null
    throw new ApiClientError(
      response.status,
      errorInfo?.code ?? "REQUEST_FAILED",
      errorInfo?.message ?? `Request failed with status ${response.status}`
    )
  }

  return payload.data
}
