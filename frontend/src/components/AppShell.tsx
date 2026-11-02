"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { User } from "@/lib/types";

const NAV = [
  { href: "/slots", label: "Jadwal tersedia", adminOnly: false },
  { href: "/bookings", label: "Booking saya", adminOnly: false },
  { href: "/admin", label: "Admin dashboard", adminOnly: true },
];

export default function AppShell({ title, children }: { title: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) {
      router.replace("/login");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(JSON.parse(raw));
  }, [router]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.replace("/login");
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen bg-[#FAF9F6] text-[#1C1C1A]">
      <aside className="flex w-60 flex-col border-r border-[#E7E3DB] bg-white">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#9D1C3B] font-semibold text-white">
            D
          </span>
          <div>
            <p className="text-sm font-semibold">Donorly</p>
            <p className="text-[11px] text-[#6B6B6B]">Donor &amp; Medical Care</p>
          </div>
        </div>

        <nav className="mt-4 flex-1 px-3">
          <p className="px-2 text-[11px] font-medium text-[#6B6B6B]">MENU UTAMA</p>
          <ul className="mt-2 space-y-1">
            {NAV.filter((n) => !n.adminOnly || user.role === "admin").map((n) => {
              const active = pathname === n.href || pathname.startsWith(n.href + "/");
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    className={`block rounded-lg px-3 py-2 text-sm ${
                      active
                        ? "bg-[#FBEAEE] font-medium text-[#9D1C3B]"
                        : "text-[#444441] hover:bg-[#F3F0EA]"
                    }`}
                  >
                    {n.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center justify-between border-t border-[#E7E3DB] p-4">
          <div>
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-[#6B6B6B]">{user.email}</p>
          </div>
          <button onClick={logout} className="text-sm text-[#9D1C3B] hover:underline">
            Keluar
          </button>
        </div>
      </aside>

      <div className="flex-1">
        <header className="border-b border-[#E7E3DB] bg-white px-8 py-4">
          <h1 className="text-sm font-semibold">{title}</h1>
        </header>
        <main className="px-8 py-8">{children}</main>
      </div>
    </div>
  );
}
