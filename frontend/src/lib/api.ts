import { ApiResponse, User, Slot, Booking } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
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

// ---- Penyimpanan data mock di localStorage ----

const seedSlots: Slot[] = [
  { id: 1, tanggal: "2026-10-27", jam_mulai: "09:00", jam_selesai: "11:00", kuota_total: 20, kuota_sisa: 3 },
  { id: 2, tanggal: "2026-10-27", jam_mulai: "13:00", jam_selesai: "15:00", kuota_total: 20, kuota_sisa: 0 },
  { id: 3, tanggal: "2026-10-28", jam_mulai: "09:00", jam_selesai: "11:00", kuota_total: 15, kuota_sisa: 15 },
];

function loadSlots(): Slot[] {
  const raw = localStorage.getItem("mock_slots");
  if (!raw) {
    localStorage.setItem("mock_slots", JSON.stringify(seedSlots));
    return seedSlots.map((s) => ({ ...s }));
  }
  return JSON.parse(raw);
}

function saveSlots(slots: Slot[]) {
  localStorage.setItem("mock_slots", JSON.stringify(slots));
}

function loadBookings(): Booking[] {
  const raw = localStorage.getItem("mock_bookings");
  return raw ? JSON.parse(raw) : [];
}

function saveBookings(bookings: Booking[]) {
  localStorage.setItem("mock_bookings", JSON.stringify(bookings));
}

// ---- Auth ----

export async function login(
  email: string,
  password: string
): Promise<ApiResponse<{ token: string; user: User }>> {
  if (USE_MOCK) {
    if (!email || !password) {
      return { success: false, error: { code: "VALIDATION_ERROR", message: "Email dan password wajib diisi" } };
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
  return request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
}

// ---- Slots ----

export async function getSlots(): Promise<ApiResponse<Slot[]>> {
  if (USE_MOCK) {
    return { success: true, data: loadSlots() };
  }
  return request("/slots");
}

export async function createSlot(input: {
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  kuota_total: number;
}): Promise<ApiResponse<Slot>> {
  if (USE_MOCK) {
    const slots = loadSlots();
    const slot: Slot = { id: Date.now(), kuota_sisa: input.kuota_total, ...input };
    slots.push(slot);
    saveSlots(slots);
    return { success: true, data: { ...slot } };
  }
  return request("/slots", { method: "POST", body: JSON.stringify(input) });
}

// ---- Bookings ----

export async function createBooking(slotId: number): Promise<ApiResponse<Booking>> {
  if (USE_MOCK) {
    const slots = loadSlots();
    const slot = slots.find((s) => s.id === slotId);
    if (!slot || slot.kuota_sisa <= 0) {
      return { success: false, error: { code: "SLOT_FULL", message: "Kuota slot ini sudah penuh" } };
    }
    slot.kuota_sisa -= 1;
    saveSlots(slots);

    const bookings = loadBookings();
    const booking: Booking = { id: Date.now(), slot_id: slotId, status: "pending", created_at: new Date().toISOString() };
    bookings.push(booking);
    saveBookings(bookings);

    return { success: true, data: { ...booking } };
  }
  return request("/bookings", { method: "POST", body: JSON.stringify({ slot_id: slotId }) });
}

export async function getMyBookings(): Promise<ApiResponse<Booking[]>> {
  if (USE_MOCK) {
    return { success: true, data: loadBookings() };
  }
  return request("/bookings");
}

export async function getAllBookings(): Promise<ApiResponse<Booking[]>> {
  if (USE_MOCK) {
    return { success: true, data: loadBookings() };
  }
  return request("/bookings");
}

export async function getBookingById(id: number): Promise<ApiResponse<Booking>> {
  if (USE_MOCK) {
    const booking = loadBookings().find((b) => b.id === id);
    if (!booking) {
      return { success: false, error: { code: "NOT_FOUND", message: "Booking tidak ditemukan" } };
    }
    return { success: true, data: { ...booking } };
  }
  return request(`/bookings/${id}`);
}

export async function updateBookingStatus(
  id: number,
  status: "approved" | "rejected"
): Promise<ApiResponse<Booking>> {
  if (USE_MOCK) {
    const bookings = loadBookings();
    const booking = bookings.find((b) => b.id === id);
    if (!booking) {
      return { success: false, error: { code: "NOT_FOUND", message: "Booking tidak ditemukan" } };
    }
    booking.status = status;
    saveBookings(bookings);
    return { success: true, data: { ...booking } };
  }
  return request(`/bookings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
}
