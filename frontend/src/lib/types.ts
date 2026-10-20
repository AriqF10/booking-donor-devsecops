export type Role = "user" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

// Bentuk standar semua respons API (sesuai dokumen API Contract)
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}
export interface Slot {
  id: number;
  tanggal: string;      // format YYYY-MM-DD
  jam_mulai: string;    // format HH:mm
  jam_selesai: string;
  kuota_total: number;
  kuota_sisa: number;
}

export interface Booking {
  id: number;
  slot_id: number;
  status: "pending" | "approved" | "rejected" | "cancelled";
  created_at: string;
}