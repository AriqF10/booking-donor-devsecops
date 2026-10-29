"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSlot, getAllBookings, updateBookingStatus } from "@/lib/api";
import { Booking, User } from "@/lib/types";

export default function AdminPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [form, setForm] = useState({ tanggal: "", jam_mulai: "", jam_selesai: "", kuota_total: 10 });
  const [message, setMessage] = useState<string | null>(null);

  function loadBookings() {
    getAllBookings().then((res) => {
      if (res.success && res.data) setBookings(res.data);
    });
  }

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) {
      router.replace("/login");
      return;
    }

    const user: User = JSON.parse(raw);
    if (user.role !== "admin") {
      router.replace("/slots");
      return;
    }

    loadBookings();
  }, []);

  async function handleCreateSlot(e: FormEvent) {
    e.preventDefault();
    const res = await createSlot(form);
    setMessage(res.success ? "Slot berhasil dibuat." : res.error?.message ?? "Gagal membuat slot");
    if (res.success) setForm({ tanggal: "", jam_mulai: "", jam_selesai: "", kuota_total: 10 });
  }

  async function handleDecision(id: number, status: "approved" | "rejected") {
    await updateBookingStatus(id, status);
    loadBookings();
  }

  return (
    <main className="mx-auto mt-10 max-w-2xl px-4">
      <h1 className="text-xl font-semibold">Dashboard Admin</h1>

      <section className="mt-6">
        <h2 className="font-medium">Tambah jadwal</h2>
        <form onSubmit={handleCreateSlot} className="mt-3 grid grid-cols-2 gap-3">
          <input
            type="date"
            required
            value={form.tanggal}
            onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
            className="col-span-2 rounded border px-3 py-2"
          />
          <input
            type="time"
            required
            value={form.jam_mulai}
            onChange={(e) => setForm({ ...form, jam_mulai: e.target.value })}
            className="rounded border px-3 py-2"
          />
          <input
            type="time"
            required
            value={form.jam_selesai}
            onChange={(e) => setForm({ ...form, jam_selesai: e.target.value })}
            className="rounded border px-3 py-2"
          />
          <input
            type="number"
            min={1}
            required
            value={form.kuota_total}
            onChange={(e) => setForm({ ...form, kuota_total: Number(e.target.value) })}
            className="col-span-2 rounded border px-3 py-2"
            placeholder="Kuota total"
          />
          <button type="submit" className="col-span-2 rounded bg-red-700 py-2 text-white">
            Tambah jadwal
          </button>
        </form>
        {message && <p className="mt-2 text-sm text-green-600">{message}</p>}
      </section>

      <section className="mt-10">
        <h2 className="font-medium">Booking masuk</h2>
        <ul className="mt-3 divide-y border-y">
          {bookings.map((booking) => (
            <li key={booking.id} className="flex items-center justify-between py-3">
              <span className="text-sm">
                Booking #{booking.id} · {booking.status}
              </span>
              {booking.status === "pending" && (
                <span className="flex gap-2">
                  <button
                    onClick={() => handleDecision(booking.id, "approved")}
                    className="rounded border border-green-600 px-3 py-1 text-sm text-green-600"
                  >
                    Setujui
                  </button>
                  <button
                    onClick={() => handleDecision(booking.id, "rejected")}
                    className="rounded border border-red-600 px-3 py-1 text-sm text-red-600"
                  >
                    Tolak
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
