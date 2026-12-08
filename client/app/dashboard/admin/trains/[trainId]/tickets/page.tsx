import { TrainTicketsEmptyView } from "@/components/operator/TrainTicketsEmptyView"
import { requireDashboardRole } from "@/lib/dashboard-auth"

interface AdminTrainTicketsPageProps {
  params: Promise<{ trainId: string }>
}

// অ্যাডমিনের জন্য নির্দিষ্ট ট্রেনের টিকিট পেজ (/dashboard/admin/trains/[trainId]/tickets)
export default async function AdminTrainTicketsPage({
  params,
}: Readonly<AdminTrainTicketsPageProps>) {
  await requireDashboardRole("admin")
  const { trainId } = await params
  return <TrainTicketsEmptyView portalRole="admin" trainId={trainId} />
}
