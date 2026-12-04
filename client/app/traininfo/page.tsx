import type { Metadata } from "next"

// /traininfo রুটে /search পেজের একই ভিউ ও ফাংশনালিটি কোড ডুপ্লিকেশন ছাড়াই পুনর্ব্যবহার করা হয়েছে
export const metadata: Metadata = {
  title: "Train Info | RailSheba",
  description: "Browse all active trains or search specific routes on RailSheba.",
}

export { default } from "../search/page"
