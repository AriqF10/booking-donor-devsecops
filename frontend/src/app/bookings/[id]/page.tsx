"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getBookingById } from "@/lib/api";
import { Booking } from "@/lib/types";
import AppShell from "@/components/AppShell";
import StatusBadge from "@/components/StatusBadge";

export default function BookingDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBookingById(id).then((res) => {
      if (res.success && res.data) setBooking(res.data);
      else setError(res.error?.message ?? "Gagal memuat booking");
      setLoading(false);
    });
  }, [id]);

  return (
    <AppShell title="Detail booking">
      <div className="mx-auto max-w-md">
        <button onClick={() => router.push("/bookings")} className="text-sm text-[#6B6B6B] hover:text-[#1C1C1A]">
          ← Kembali
        </button>

        {loading ? (
          <p className="mt-6 text-sm text-[#6B6B6B]">Memuat...</p>
        ) : error ? (
          <p className="mt-6 rounded-lg bg-[#FBEAEE] px-4 py-3 text-sm text-[#9D1C3B]">{error}</p>
        ) : (
          <div className="mt-4 rounded-xl border border-[#E7E3DB] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Booking #{booking!.id}</h2>
              <StatusBadge status={booking!.status} />
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between border-b border-[#F0EBE3] pb-3">
                <dt className="text-[#6B6B6B]">Slot ID</dt>
                <dd>{booking!.slot_id}</dd>
              </div>
              <div className="flex justify-between border-b border-[#F0EBE3] pb-3">
                <dt className="text-[#6B6B6B]">Status</dt>
                <dd>{booking!.status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6B6B6B]">Dibuat</dt>
                <dd>{new Date(booking!.created_at).toLocaleString("id-ID")}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </AppShell>
  );
}
