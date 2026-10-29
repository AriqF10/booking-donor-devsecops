import { ApiResponse, User, Slot, Booking } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL; // kosong = pakai mock
const USE_MOCK = !BASE_URL;

async function request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return res.json();
}
export async function login(
  email: string,
  password: string
): Promise<ApiResponse<{ token: string; user: User }>> {
  if (USE_MOCK) {
    if (!email || !password) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Email dan password wajib diisi" },
      };
    }
    const isAdmin = email.startsWith("admin");
    return {
      success: true,
      data: {
        token: "mock-token",
        user: { id: 1, name: isAdmin ? "Admin" : "Pengguna", email, role: isAdmin ? "admin" : "user" },
      },
    };
  }

  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}
const mockSlots: Slot[] = [
  { id: 1, tanggal: "2026-10-27", jam_mulai: "09:00", jam_selesai: "11:00", kuota_total: 20, kuota_sisa: 3 },
  { id: 2, tanggal: "2026-10-27", jam_mulai: "13:00", jam_selesai: "15:00", kuota_total: 20, kuota_sisa: 0 },
  { id: 3, tanggal: "2026-10-28", jam_mulai: "09:00", jam_selesai: "11:00", kuota_total: 15, kuota_sisa: 15 },
];

export async function getSlots(): Promise<ApiResponse<Slot[]>> {
  if (USE_MOCK) {
    return { success: true, data: mockSlots.map((s) => ({ ...s })) };
  }
  return request("/slots");
}

const mockBookings: Booking[] = [
  { id: 101, slot_id: 1, status: "pending", created_at: "2026-10-27T09:00:00Z" },
  { id: 102, slot_id: 3, status: "approved", created_at: "2026-10-28T09:00:00Z" },
];

export async function getMyBookings(): Promise<ApiResponse<Booking[]>> {
  if (USE_MOCK) {
    return { success: true, data: mockBookings.map((b) => ({ ...b })) };
  }
  return request("/bookings");
}

export async function getBookingById(id: number): Promise<ApiResponse<Booking>> {
  if (USE_MOCK) {
    const booking = mockBookings.find((b) => b.id === id);
    if (!booking) {
      return { success: false, error: { code: "FORBIDDEN", message: "Anda tidak memiliki akses ke booking ini" } };
    }
    return { success: true, data: { ...booking } };
  }
  return request(`/bookings/${id}`);
}

export async function createBooking(slotId: number): Promise<ApiResponse<Booking>> {
  if (USE_MOCK) {
    const slot = mockSlots.find((s) => s.id === slotId);
    if (!slot || slot.kuota_sisa <= 0) {
      return { success: false, error: { code: "SLOT_FULL", message: "Kuota slot ini sudah penuh" } };
    }
    slot.kuota_sisa -= 1;
    return {
      success: true,
      data: { id: Date.now(), slot_id: slotId, status: "pending", created_at: new Date().toISOString() },
    };
  }
  return request("/bookings", { method: "POST", body: JSON.stringify({ slot_id: slotId }) });
}