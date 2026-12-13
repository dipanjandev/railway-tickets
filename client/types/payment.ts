// ব্যাকএন্ড GET /api/v1/payments থেকে আসা পেমেন্ট রেকর্ডের শেয়ার্ড ফ্রন্টএন্ড টাইপ

export type PaymentStatus =
  | "INITIATED"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED"

export type PaymentProvider = "SSLCOMMERZ"
export type PaymentCurrency = "BDT"

export interface PaymentUserSummary {
  name: string
  email: string
}

export interface PaymentBookingSummary {
  pnr: string | null
  trainNumber: string
  trainName: string
  journeyDate: string
  fromStationName: string
  toStationName: string
  status: string
  seatCount: number
}

export interface AdminPaymentRecord {
  id: string
  bookingId: string
  userId: string
  provider: PaymentProvider
  providerTransactionId: string
  providerValidationId?: string
  status: PaymentStatus
  amount: number
  currency: PaymentCurrency
  bankTransactionId?: string
  cardType?: string
  paidAt?: string
  createdAt: string
  updatedAt: string
  user: PaymentUserSummary | null
  booking: PaymentBookingSummary | null
}

// ব্যাকএন্ড GET /api/v1/payments-এর পেজিনেশন মেটাডেটা ও পূর্ণাঙ্গ রেসপন্স টাইপ
export interface PaymentPaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface PaginatedPaymentsResponse {
  payments: AdminPaymentRecord[]
  pagination: PaymentPaginationMeta
}
