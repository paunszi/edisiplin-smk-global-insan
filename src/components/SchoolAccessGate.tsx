"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useApp } from "@/lib/store";

export function SchoolAccessGate({ children }: { children: React.ReactNode }) {
  const { loading, isGateUnlocked, user, mode, schoolAccessCode, unlockGate, unlockGateDemo } = useApp();
  const pathname = usePathname();

  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState("");

  if (pathname?.startsWith("/ortu")) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-slate-500">
        Memuat portal sekolah...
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
      setError("Kode akses tidak sesuai. Silakan hubungi pihak sekolah.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-smk-global-insan.jpg"
            alt="Logo SMK Global Insan Tangerang"
            className="w-16 h-16 mx-auto object-contain"
          />
          <div className="space-y-1 pt-1">
            <h1 className="text-base font-bold text-slate-900">E-Disiplin SMK Global Insan</h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Portal internal warga sekolah. Masukkan kode akses untuk melanjutkan.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kode Akses Sekolah
            </label>
            <div className="relative">
              <input
                type={showCode ? "text" : "password"}
                required
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError("");
                }}
                placeholder="Masukkan kode akses"
                className="w-full pl-3.5 pr-9 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => setShowCode(!showCode)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Tampilkan kode"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition"
          >
            Buka Portal Sekolah
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 space-y-2">
          <div className="text-[11px] text-slate-500 text-center">
            Orang tua / wali murid dapat mengecek riwayat putra/putrinya secara langsung:
          </div>
          <Link
            href="/ortu"
            className="w-full py-2.5 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-between transition"
          >
            <span>Portal Orang Tua / Wali Murid</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
          </Link>
        </div>

        {mode === "demo" && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Kode demo: <code className="font-mono font-semibold text-slate-700">{schoolAccessCode}</code>
            </span>
            <button
              type="button"
              onClick={unlockGateDemo}
              className="font-semibold text-blue-700 hover:underline"
            >
              Lewati (Mode Demo) &rarr;
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
