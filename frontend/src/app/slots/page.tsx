"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSlots, createBooking } from "@/lib/api";
import { Slot } from "@/lib/types";

export default function SlotsPage() {
  const router = useRouter();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadSlots() {
    const res = await getSlots();
    if (res.success && res.data) setSlots(res.data);
    setLoading(false);
  }

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }
    loadSlots();
  }, []);

  async function handleBook(slot: Slot) {
    setBookingId(slot.id);
    setMessage(null);
    const res = await createBooking(slot.id);
    setBookingId(null);

    if (!res.success) {
      setMessage({ type: "error", text: res.error?.message ?? "Booking gagal" });
      return;
    }
    setMessage({ type: "success", text: `Booking untuk ${slot.tanggal} berhasil diajukan.` });
    loadSlots();
  }

  if (loading) return <p className="mt-20 text-center">Memuat jadwal...</p>;

  return (
    <main className="mx-auto mt-10 max-w-2xl px-4">
      <h1 className="text-xl font-semibold">Jadwal tersedia</h1>

      {message && (
        <p className={`mt-4 text-sm ${message.type === "success" ? "text-green-500" : "text-red-500"}`}>
          {message.text}
        </p>
      )}

      <ul className="mt-6 divide-y border-y">
        {slots.map((slot) => {
          const penuh = slot.kuota_sisa <= 0;
          return (
            <li key={slot.id} className="flex items-center justify-between py-4">
              <div>
                <p className="font-medium">{slot.tanggal}</p>
                <p className="text-sm opacity-70">
                  {slot.jam_mulai}–{slot.jam_selesai} · sisa {slot.kuota_sisa}/{slot.kuota_total}
                </p>
              </div>
              <button
                onClick={() => handleBook(slot)}
                disabled={penuh || bookingId === slot.id}
                className="rounded bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                {penuh ? "Penuh" : bookingId === slot.id ? "Memproses..." : "Booking"}
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}