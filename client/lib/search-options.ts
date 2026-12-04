// সার্ভার এবং ক্লায়েন্ট উভয় কম্পোনেন্টে নিরাপদে ব্যবহারের জন্য সার্চ সাজেশন ও সিট ক্লাস কনস্ট্যান্ট
export type SeatClassOption = "ALL" | "SHOVON_CHAIR" | "SNIGDHA" | "AC_B"

export interface ClassSelectOption {
  value: SeatClassOption
  label: string
}

// সার্চ ইনপুটে টাইপ করার সময় ঐচ্ছিক অটোকমপ্লিট সাজেশনের জন্য প্রচলিত কিছু স্টেশনের নাম (ইউজার যেকোনো নাম লিখতে পারবেন)
export const SUGGESTED_STATION_NAMES: readonly string[] = [
  "Dhaka",
  "Chattogram",
  "Sylhet",
  "Rajshahi",
  "Khulna",
  "Rangpur",
  "Mymensingh",
  "Cumilla",
  "Bhairab",
  "Cox's Bazar",
  "Dinajpur",
  "Jashore",
]

// সার্চ ফর্ম এবং URL query যাচাইয়ের জন্য অনুমোদিত আসন শ্রেণির তালিকা
export const SEAT_CLASS_OPTIONS: readonly ClassSelectOption[] = [
  { value: "ALL", label: "All Classes" },
  { value: "SHOVON_CHAIR", label: "SHOVON_CHAIR — Shovon Chair" },
  { value: "SNIGDHA", label: "SNIGDHA — AC Chair" },
  { value: "AC_B", label: "AC_B — AC Berth" },
]
