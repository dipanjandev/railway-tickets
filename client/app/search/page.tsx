import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Search Trains | RailSheba",
  description: "Detailed train search page for RailSheba.",
}

// হোমপেজের Search বাটনে ক্লিক করলে ইউজারকে এই ডেডিকেটেড সার্চ পেজে নিয়ে আসা হবে (আপাতত কোনো কন্টেন্ট ছাড়াই ফাঁকা পেজ রাখা হয়েছে)
export default function SearchPage() {
  return <main />
}
