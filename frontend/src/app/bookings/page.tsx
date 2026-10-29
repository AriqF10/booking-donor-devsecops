"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getMyBookings } from "@/lib/api";
import { Booking } from "@/lib/types";

const STATUS_LABEL: Record<Booking["status"], string> = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
};

export default function BookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }

    getMyBookings().then((res) => {
      if (res.success && res.data) setBookings(res.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <p className="mt-20 text-center">Memuat...</p>;

  return (
    <main className="mx-auto mt-10 max-w-2xl px-4">
      <h1 className="text-xl font-semibold">Booking saya</h1>

      {bookings.length === 0 ? (
        <p className="mt-6 text-sm opacity-70">Belum ada booking.</p>
      ) : (
        <ul className="mt-6 divide-y border-y">
          {bookings.map((booking) => (
            <li key={booking.id} className="py-4">
              <Link href={`/bookings/${booking.id}`} className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Booking #{booking.id}</p>
                  <p className="text-sm opacity-70">{STATUS_LABEL[booking.status]}</p>
                </div>
                <span className="text-sm text-red-600">Lihat detail →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
