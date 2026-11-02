"use client";

import { useEffect, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSlot, getAllBookings, updateBookingStatus } from "@/lib/api";
import { Booking, User } from "@/lib/types";
import AppShell from "@/components/AppShell";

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
  }, [router]);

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

  const pending = bookings.filter((b) => b.status === "pending");

  return (
    <AppShell title="Kelola sesi donor">
      <div className="mx-auto max-w-4xl">
        <h2 className="text-2xl font-semibold">Kelola sesi donor</h2>
        <p className="mt-1 text-sm text-[#6B6B6B]">Atur jadwal dan konfirmasi booking masuk.</p>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <section className="rounded-xl border border-[#E7E3DB] bg-white p-6">
            <h3 className="font-medium">Tambah jadwal</h3>
            <p className="mt-0.5 text-sm text-[#6B6B6B]">Buat sesi donor baru untuk peserta.</p>
            <form onSubmit={handleCreateSlot} className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium">Tanggal</label>
                <input type="date" required value={form.tanggal}
                  onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E7E3DB] px-3 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium">Waktu mulai</label>
                  <input type="time" required value={form.jam_mulai}
                    onChange={(e) => setForm({ ...form, jam_mulai: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E7E3DB] px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium">Waktu selesai</label>
                  <input type="time" required value={form.jam_selesai}
                    onChange={(e) => setForm({ ...form, jam_selesai: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E7E3DB] px-3 py-2" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium">Kuota peserta</label>
                <input type="number" min={1} required value={form.kuota_total}
                  onChange={(e) => setForm({ ...form, kuota_total: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[#E7E3DB] px-3 py-2" placeholder="Contoh: 20" />
              </div>
              <button type="submit" className="w-full rounded-lg bg-[#9D1C3B] py-2.5 text-sm font-medium text-white hover:bg-[#7A1530]">
                Tambah jadwal
              </button>
              {message && <p className="text-sm text-[#2F6B4F]">{message}</p>}
            </form>
          </section>

          <section className="rounded-xl border border-[#E7E3DB] bg-white p-6">
            <h3 className="font-medium">Booking masuk</h3>
            <p className="mt-0.5 text-sm text-[#6B6B6B]">Permintaan yang menunggu konfirmasi.</p>
            {pending.length === 0 ? (
              <p className="mt-4 text-sm text-[#6B6B6B]">Tidak ada booking menunggu.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {pending.map((b) => (
                  <li key={b.id} className="flex items-center justify-between rounded-lg border border-[#E7E3DB] p-3">
                    <div>
                      <p className="text-xs text-[#6B6B6B]">Booking #{b.id}</p>
                      <p className="mt-0.5 text-sm font-medium">Slot {b.slot_id}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleDecision(b.id, "rejected")}
                        className="rounded-lg border border-[#9D1C3B] px-3 py-1.5 text-sm text-[#9D1C3B] hover:bg-[#FBEAEE]">Tolak</button>
                      <button onClick={() => handleDecision(b.id, "approved")}
                        className="rounded-lg bg-[#9D1C3B] px-3 py-1.5 text-sm text-white hover:bg-[#7A1530]">Setujui</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
