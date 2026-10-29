"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getMyBookings } from "@/lib/api";
import { Booking } from "@/lib/types";
import AppShell from "@/components/AppShell";
import StatusBadge from "@/components/StatusBadge";

const FILTERS: { key: "all" | Booking["status"]; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "pending", label: "Menunggu" },
  { key: "approved", label: "Disetujui" },
  { key: "rejected", label: "Ditolak" },
];

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | Booking["status"]>("all");

  useEffect(() => {
    getMyBookings().then((res) => {
      if (res.success && res.data) setBookings(res.data);
      setLoading(false);
    });
  }, []);

  const shown = filter === "all" ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <AppShell title="Booking saya">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-2xl font-semibold">Booking saya</h2>
        <p className="mt-1 text-sm text-[#6B6B6B]">Pantau status dan detail booking Anda.</p>

        <div className="mt-6 flex w-fit gap-1 rounded-lg border border-[#E7E3DB] bg-white p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-md px-3 py-1.5 text-sm ${
                filter === f.key ? "bg-[#9D1C3B] text-white" : "text-[#444441] hover:bg-[#F3F0EA]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-[#6B6B6B]">Memuat...</p>
        ) : shown.length === 0 ? (
          <p className="mt-6 text-sm text-[#6B6B6B]">Belum ada booking.</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {shown.map((b) => (
              <li key={b.id} className="rounded-xl border border-[#E7E3DB] bg-white p-5">
                <Link href={`/bookings/${b.id}`} className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#6B6B6B]">Booking #{b.id}</p>
                    <p className="mt-0.5 font-medium">Slot {b.slot_id}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <StatusBadge status={b.status} />
                    <span className="text-sm text-[#9D1C3B]">Lihat detail →</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
