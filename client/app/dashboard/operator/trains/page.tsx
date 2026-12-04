import { AddTrainForm } from "@/components/operator/AddTrainForm"

// অপারেটরের জন্য ট্রেন যোগ করার ড্যাশবোর্ড পেজ (/dashboard/operator/trains)
export default function OperatorTrainsPage() {
  // TODO: ভবিষ্যতে এখানে সার্ভার থেকে বিদ্যমান ট্রেনের তালিকা ফেচ করে টেবিলে দেখানো ও ডিলিট বাটন যুক্ত করা যাবে।
  return <AddTrainForm />
}
