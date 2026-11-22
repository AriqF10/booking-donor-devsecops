"use client";

import { useEffect, useState } from "react";
import { getSlots, createBooking } from "@/lib/api";
import { Slot } from "@/lib/types";
import AppShell from "@/components/AppShell";

export default function SlotsPage() {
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  return (
    <AppShell title="Pilih jadwal donor">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-2xl font-semibold">Pilih jadwal donor</h2>
        <p className="mt-1 text-sm text-[#6B6B6B]">Temukan sesi yang sesuai dengan waktu Anda.</p>

        {message && (
          <p
            className={`mt-4 rounded-lg px-4 py-2 text-sm ${
              message.type === "success"
                ? "bg-[#EAF1EC] text-[#2F6B4F]"
                : "bg-[#FBEAEE] text-[#9D1C3B]"
            }`}
          >
            {message.text}
          </p>
        )}

        {loading ? (
          <p className="mt-6 text-sm text-[#6B6B6B]">Memuat jadwal...</p>
        ) : (
          <ul className="mt-6 space-y-3">
            {slots.map((slot) => {
              const penuh = slot.kuota_sisa <= 0;
              const persen = Math.round((slot.kuota_sisa / slot.kuota_total) * 100);
              return (
                <li key={slot.id} className="rounded-xl border border-[#E7E3DB] bg-white p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <p className="font-medium">{slot.tanggal}</p>
                      <p className="mt-1 text-sm text-[#6B6B6B]">
                        {slot.jam_mulai}–{slot.jam_selesai} · sisa {slot.kuota_sisa}/{slot.kuota_total} peserta
                      </p>
                      <div className="mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[#F0EBE3]">
                        <div
                          className="h-full rounded-full bg-[#9D1C3B]"
                          ref={(el) => {
                            // Diatur lewat JavaScript, bukan atribut style, agar lolos CSP style-src
                            if (el) el.style.width = `${persen}%`;
                          }}
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => handleBook(slot)}
                      disabled={penuh || bookingId === slot.id}
                      className="rounded-lg bg-[#9D1C3B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7A1530] disabled:bg-[#D9D2C8] disabled:text-[#8A857C]"
                    >
                      {penuh ? "Penuh" : bookingId === slot.id ? "Memproses..." : "Booking"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
