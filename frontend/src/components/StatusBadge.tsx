import { Booking } from "@/lib/types";

const MAP: Record<Booking["status"], { label: string; cls: string }> = {
  pending: { label: "Menunggu", cls: "bg-[#FBF0D9] text-[#8A6D1B]" },
  approved: { label: "Disetujui", cls: "bg-[#EAF1EC] text-[#2F6B4F]" },
  rejected: { label: "Ditolak", cls: "bg-[#FBEAEE] text-[#9D1C3B]" },
  cancelled: { label: "Dibatalkan", cls: "bg-[#F0EBE3] text-[#6B6B6B]" },
};

export default function StatusBadge({ status }: { status: Booking["status"] }) {
  const s = MAP[status];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}
