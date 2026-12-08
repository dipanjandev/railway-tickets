import { TrainBookingsClient } from "@/components/operator/TrainBookingsClient"
import { requireDashboardRole } from "@/lib/dashboard-auth"

interface AdminTrainTicketsPageProps {
  params: Promise<{ trainId: string }>
}

// অ্যাডমিনের জন্য নির্দিষ্ট ট্রেনের বুকিং ও টিকিট তালিকা পেজ (/dashboard/admin/trains/[trainId]/tickets)
export default async function AdminTrainTicketsPage({
  params,
}: Readonly<AdminTrainTicketsPageProps>) {
  const currentUser = await requireDashboardRole("admin")
  const { trainId } = await params
  return (
    <TrainBookingsClient
      portalRole="admin"
      trainId={trainId}
      currentUserId={currentUser.id}
    />
  )
}
