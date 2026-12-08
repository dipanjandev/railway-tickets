import { TrainTicketsEmptyView } from "@/components/operator/TrainTicketsEmptyView"
import { requireDashboardRole } from "@/lib/dashboard-auth"

interface OperatorTrainTicketsPageProps {
  params: Promise<{ trainId: string }>
}

// অপারেটরের জন্য নির্দিষ্ট ট্রেনের টিকিট পেজ (/dashboard/operator/trains/[trainId]/tickets)
export default async function OperatorTrainTicketsPage({
  params,
}: Readonly<OperatorTrainTicketsPageProps>) {
  await requireDashboardRole("operator")
  const { trainId } = await params
  return <TrainTicketsEmptyView portalRole="operator" trainId={trainId} />
}
