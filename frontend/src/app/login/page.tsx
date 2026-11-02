"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await login(email, password);
    setLoading(false);
    if (!res.success || !res.data) {
      setError(res.error?.message ?? "Login gagal");
      return;
    }
    localStorage.setItem("token", res.data.token);
    localStorage.setItem("user", JSON.stringify(res.data.user));
    router.push("/slots");
  }

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-[#9D1C3B] p-12 text-white md:flex">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white font-semibold text-[#9D1C3B]">
            D
          </span>
          <div>
            <p className="font-semibold">Donorly</p>
            <p className="text-[11px] text-white/70">Donor &amp; Medical Care</p>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium tracking-wide text-white/70">SATU LANGKAH KECIL, DAMPAK BESAR</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight">
            Berbagi kehidupan,
            <br />
            dimulai dari Anda.
          </h1>
          <p className="mt-4 max-w-sm text-sm text-white/80">
            Atur jadwal donor darah dan pemeriksaan kesehatan dengan lebih mudah dan terorganisir.
          </p>
        </div>

        <p className="text-xs text-white/60">Setiap donasi berarti harapan baru untuk mereka yang membutuhkan.</p>
      </div>

      <div className="flex w-full items-center justify-center bg-[#FAF9F6] p-6 md:w-1/2">
        <div className="w-full max-w-sm rounded-2xl border border-[#E7E3DB] bg-white p-8">
          <p className="text-xs font-medium tracking-wide text-[#9D1C3B]">SELAMAT DATANG KEMBALI</p>
          <h2 className="mt-2 text-2xl font-semibold text-[#1C1C1A]">Masuk ke Donorly</h2>
          <p className="mt-1 text-sm text-[#6B6B6B]">Gunakan akun Anda untuk melanjutkan.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#1C1C1A]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E7E3DB] bg-white px-3 py-2 text-sm text-[#1C1C1A] outline-none focus:border-[#9D1C3B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1C1C1A]">Kata sandi</label>
              <div className="relative mt-1">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E7E3DB] bg-white px-3 py-2 pr-20 text-sm text-[#1C1C1A] outline-none focus:border-[#9D1C3B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#9D1C3B]"
                >
                  {showPw ? "Sembunyikan" : "Lihat"}
                </button>
              </div>
            </div>

            {error && <p className="text-sm text-[#9D1C3B]">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#9D1C3B] py-2.5 text-sm font-medium text-white hover:bg-[#7A1530] disabled:opacity-50"
            >
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
