"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getBookingById } from "@/lib/api";
import { Booking } from "@/lib/types";

export default function BookingDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }

    getBookingById(id).then((res) => {
      if (res.success && res.data) setBooking(res.data);
      else setError(res.error?.message ?? "Gagal memuat booking");
      setLoading(false);
    });
  }, [id]);

  if (loading) return <p className="mt-20 text-center">Memuat...</p>;

  if (error) {
    return (
      <main className="mx-auto mt-20 max-w-sm px-4 text-center">
        <p className="text-red-600">{error}</p>
        <button onClick={() => router.push("/bookings")} className="mt-4 text-sm text-red-600 underline">
          Kembali ke daftar booking
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto mt-10 max-w-md px-4">
      <button onClick={() => router.push("/bookings")} className="text-sm opacity-70">
        ← Kembali
      </button>

      <div className="mt-4 rounded border p-5">
        <h1 className="text-lg font-semibold">Booking #{booking!.id}</h1>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="opacity-70">Slot ID</dt>
            <dd>{booking!.slot_id}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="opacity-70">Status</dt>
            <dd>{booking!.status}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="opacity-70">Dibuat</dt>
            <dd>{new Date(booking!.created_at).toLocaleString("id-ID")}</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
