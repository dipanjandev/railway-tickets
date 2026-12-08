import { TrainBookingsClient } from "@/components/operator/TrainBookingsClient"
import { requireDashboardRole } from "@/lib/dashboard-auth"

interface OperatorTrainTicketsPageProps {
  params: Promise<{ trainId: string }>
}

// অপারেটরের জন্য নির্দিষ্ট ট্রেনের বুকিং ও টিকিট তালিকা পেজ (/dashboard/operator/trains/[trainId]/tickets)
export default async function OperatorTrainTicketsPage({
  params,
}: Readonly<OperatorTrainTicketsPageProps>) {
  const currentUser = await requireDashboardRole("operator")
  const { trainId } = await params
  return (
    <TrainBookingsClient
      portalRole="operator"
      trainId={trainId}
      currentUserId={currentUser.id}
    />
  )
}
