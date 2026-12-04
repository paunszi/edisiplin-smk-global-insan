"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Users, Zap } from "lucide-react";
import { useApp } from "@/lib/store";

export function SchoolAccessGate({ children }: { children: React.ReactNode }) {
  const { loading, isGateUnlocked, user, mode, schoolAccessCode, unlockGate, unlockGateDemo } = useApp();
  const pathname = usePathname();

  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState("");

  // Izinkan halaman khusus /ortu diakses langsung menggunakan NISN + PIN Anak (misal dari link WA Wali Kelas)
  if (pathname?.startsWith("/ortu")) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500 font-medium">
        Memeriksa keamanan akses portal sekolah...
      </div>
    );
  }

  if (isGateUnlocked || user) {
    return <>{children}</>;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const ok = unlockGate(code);
    if (!ok) {
      setError("Kode akses sekolah tidak sesuai. Hubungi pihak sekolah / TU / Guru BK.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Top Banner */}
        <div className="bg-blue-700 px-6 py-5 text-white text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-white p-1.5 shadow-md flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-smk-global-insan.jpg"
              alt="Logo SMK Global Insan"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-800/80 text-[11px] font-bold tracking-wide uppercase">
              <Lock className="w-3 h-3" /> Proteksi Privasi Data Siswa
            </span>
            <h1 className="text-lg font-extrabold mt-1.5">Portal E-Disiplin SMK Global Insan</h1>
            <p className="text-xs text-blue-100 leading-relaxed">
              Masukkan kode verifikasi warga sekolah untuk membuka portal, atau masuk melalui menu khusus Orang Tua / Wali.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Form Kode Sekolah */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block text-xs font-bold text-slate-800">
              Kode Akses Lingkungan Sekolah
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showCode ? "text" : "password"}
                required
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError("");
                }}
                placeholder="Masukkan kode akses sekolah..."
                className="w-full pl-10 pr-10 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none text-sm font-mono font-bold tracking-wider uppercase"
              />
              <button
                type="button"
                onClick={() => setShowCode(!showCode)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Tampilkan kode"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-extrabold transition shadow-sm flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Verifikasi &amp; Buka Portal Sekolah
            </button>
          </form>

          {/* Shortcut Portal Orang Tua (Untuk Ortu Mudah Cek Anak Tanpa Lihat Data Siswa Lain) */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Users className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-extrabold text-emerald-950">Khusus Orang Tua / Wali Murid</div>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Ingin langsung melihat poin prestasi &amp; kedisiplinan putra/putri Anda dengan mudah? Gunakan PIN khusus anak Anda:
                </p>
              </div>
            </div>
            <Link
              href="/ortu"
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition shadow-xs"
            >
              👨‍👩‍👦 Buka Halaman Cek Poin Anak (Khusus Ortu)
            </Link>
          </div>

          {/* Demo Fast Access */}
          {mode === "demo" && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-bold text-slate-700 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-500" /> Mode Demo Pengujian Aktif
                </span>
                <span>
                  Kode default: <code className="font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">{schoolAccessCode}</code>
                </span>
              </div>
              <button
                type="button"
                onClick={unlockGateDemo}
                className="w-full py-2.5 px-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-extrabold transition flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-600" />
                ⚡ Buka Cepat Gerbang Sekolah (1-Klik Demo)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
