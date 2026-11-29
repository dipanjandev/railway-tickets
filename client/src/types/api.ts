export type ClassType = "SHOVON_CHAIR" | "SNIGDHA" | "AC_B";

export type UserRole = "PASSENGER" | "ADMIN";

export type ScheduleStatus = "ACTIVE" | "DELAYED" | "CANCELLED";

export type BookingStatus = "LOCKED" | "CONFIRMED" | "CANCELLED";

export type SeatStatus = "AVAILABLE" | "LOCKED" | "BOOKED";

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
