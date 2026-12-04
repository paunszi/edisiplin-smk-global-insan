"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, LogIn, ShieldCheck, UserCheck } from "lucide-react";
import { useApp } from "@/lib/store";

export default function LoginPage() {
  const { mode, login, loginDemoAs } = useApp();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showCautionModal, setShowCautionModal] = useState(false);
  const [cautionMessage, setCautionMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await login(username, password);
    setSubmitting(false);
    if (!res.ok) {
      const msg = res.error || "Username atau kata sandi yang Anda masukkan salah. Silakan periksa kembali.";
      setError(msg);
      setCautionMessage(msg);
      setShowCautionModal(true);
      return;
    }
    router.push("/dashboard");
  };

  const handleQuickDemo = (staffId: string) => {
    loginDemoAs(staffId);
    router.push("/dashboard");
  };

  return (
    <div className="max-w-md mx-auto py-4 space-y-4">
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Beranda Pencarian Siswa
      </Link>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-smk-global-insan.jpg"
            alt="Logo SMK Global Insan Tangerang"
            className="w-24 h-24 mx-auto object-contain"
          />
          <h1 className="text-lg font-extrabold text-slate-900">Login Guru &amp; Admin / BK</h1>
          <p className="text-xs text-slate-500">
            Halaman ini khusus untuk tenaga pendidik SMK Global Insan Tangerang. Siswa &amp; Orang Tua cukup mencari langsung dari Beranda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
            <input
              type="text"
              required
              autoCapitalize="none"
              autoCorrect="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: admin atau avandi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-50 transition"
          >
            <LogIn className="w-4 h-4" />
            {submitting ? "Memproses..." : "Masuk"}
          </button>
        </form>

        {mode === "demo" && (
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-slate-700 text-center flex items-center justify-center gap-1.5">
              <span>⚡ Login Cepat (Mode Demo Pengujian)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickDemo("staff-bk")}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                Masuk sbg Admin / BK
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo("staff-avandi")}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-xs font-bold hover:bg-slate-100 transition shadow-xs"
              >
                <UserCheck className="w-4 h-4" />
                Masuk sbg Guru (Wali Kelas)
              </button>
            </div>
            <p className="text-[11px] text-slate-500 text-center leading-relaxed">
              Tombol ini hanya aktif pada <strong>Mode Demo Pengujian</strong> agar Bapak/Ibu Guru mudah mencoba fitur. Pada server produksi sekolah, login dikunci penuh dengan kata sandi terenkripsi sehingga <strong>100% aman dari pembajakan siswa</strong>.
            </p>
          </div>
        )}
      </div>

      {/* Pop-up Caution / Peringatan Login Gagal */}
      {showCautionModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowCautionModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 mx-auto rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Perhatian / Login Gagal</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {cautionMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCautionModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition"
            >
              Tutup &amp; Coba Lagi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
