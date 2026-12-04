"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  ShieldCheck,
  TriangleAlert,
  UserCheck,
  Zap,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { formatDateTimeID, getDisiplinStage } from "@/lib/disiplin";
import { Avatar } from "@/components/Avatar";
import type { GradeLevel, PointRecord, StudentWithScore, WarningLog } from "@/types/database";

function OrtuPortalInner() {
  const { loading, mode, isGateUnlocked, verifyParentAccess } = useApp();
  const searchParams = useSearchParams();

  const [nisnInput, setNisnInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const [activeStudent, setActiveStudent] = useState<StudentWithScore | null>(null);
  const [records, setRecords] = useState<PointRecord[]>([]);
  const [warnings, setWarnings] = useState<WarningLog[]>([]);
  const [gradeFilter, setGradeFilter] = useState<"ALL" | GradeLevel>("ALL");

  // Auto-login apabila orang tua mengeklik Magic Link WhatsApp dari Wali Kelas / BK (?nisn=...&pin=...)
  useEffect(() => {
    if (loading) return;
    const urlNisn = searchParams.get("nisn")?.trim() || "";
    const urlPin = searchParams.get("pin")?.trim() || "";
    if (urlNisn && urlPin) {
      setNisnInput(urlNisn);
      setPinInput(urlPin);
      verifyParentAccess(urlNisn, urlPin).then((res) => {
        if (res.ok && res.student) {
          setActiveStudent(res.student);
          setRecords(res.records || []);
          setWarnings(res.warnings || []);
          setError("");
        } else if (res.error) {
          setError(res.error);
        }
      });
    }
  }, [loading, searchParams, verifyParentAccess]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setChecking(true);
    const res = await verifyParentAccess(nisnInput, pinInput);
    setChecking(false);
    if (!res.ok || !res.student) {
      setError(res.error || "Gagal membuka data anak.");
      return;
    }
    setActiveStudent(res.student);
    setRecords(res.records || []);
    setWarnings(res.warnings || []);
  };

  const handleDemoStudent = async (nisn: string, pin: string) => {
    setNisnInput(nisn);
    setPinInput(pin);
    setError("");
    const res = await verifyParentAccess(nisn, pin);
    if (res.ok && res.student) {
      setActiveStudent(res.student);
      setRecords(res.records || []);
      setWarnings(res.warnings || []);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-base text-slate-600">Memuat halaman Orang Tua / Wali...</div>;
  }

  // === TAMPILAN SETELAH ORANG TUA MASUK AKUN ANAK ===
  if (activeStudent) {
    const stage = getDisiplinStage(activeStudent.current_score, activeStudent.has_instant_out);
    const filteredRecords =
      gradeFilter === "ALL"
        ? records
        : records.filter((r) => (r.grade_level_snapshot || activeStudent.grade_level) === gradeFilter);

    const statusBanner =
      stage.tone === "danger"
        ? {
            bg: "bg-rose-600 text-white",
            box: "bg-rose-50 border-rose-200 text-rose-900",
            headline: "Perhatian Khusus: Mohon Komunikasi dengan Sekolah",
            desc: "Skor pelanggaran putra/putri Bapak/Ibu telah memasuki tahap Surat Peringatan / Panggilan Orang Tua.",
          }
        : stage.tone === "warn"
        ? {
            bg: "bg-amber-500 text-white",
            box: "bg-amber-50 border-amber-200 text-amber-950",
            headline: "Tahap Pembinaan Sekolah (Wali Kelas / BK)",
            desc: "Putra/putri Bapak/Ibu sedang dalam pendampingan persuasif agar semakin disiplin dan berprestasi.",
          }
        : {
            bg: "bg-emerald-600 text-white",
            box: "bg-emerald-50 border-emerald-200 text-emerald-950",
            headline: "Alhamdulillah, Status Aman & Tertib!",
            desc: "Putra/putri Bapak/Ibu mengikuti tata tertib sekolah dengan baik. Mari terus dukung prestasinya!",
          };

    const waMessage = encodeURIComponent(
      `Assalamualaikum Bapak/Ibu Wali Kelas ${activeStudent.class_name} (${activeStudent.wali_kelas_name}), saya Orang Tua/Wali dari *${activeStudent.full_name}* (NISN: ${activeStudent.nisn}). Saya baru saja memantau perkembangan poin anak saya melalui Portal E-Disiplin SMK Global Insan dan ingin berkoordinasi.`
    );

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Bar Mudah Dipahami */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
            <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
            Mode Khusus Orang Tua (100% Aman &amp; Hanya Baca — Poin Tidak Dapat Diubah Siswa)
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveStudent(null);
              setNisnInput("");
              setPinInput("");
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-bold text-slate-700 transition"
          >
            <LogOut className="w-4 h-4" />
            Keluar / Cek Anak Lain
          </button>
        </div>

        {/* Kartu Identitas Besar & Ramah Orang Tua */}
        <section className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
          <div className={`px-6 py-4 ${statusBanner.bg} flex flex-wrap items-center justify-between gap-2`}>
            <div className="font-extrabold text-base md:text-lg">{statusBanner.headline}</div>
            <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold">{stage.fullLabel}</span>
          </div>

          <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={activeStudent.full_name} src={activeStudent.avatar_url} size="xl" />
                <div>
                  <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">{activeStudent.full_name}</h1>
                  <p className="text-sm text-slate-600 font-medium mt-0.5">
                    Kelas: <strong className="text-slate-900">{activeStudent.class_name}</strong> • NISN:{" "}
                    <span className="font-mono font-bold">{activeStudent.nisn}</span>
                  </p>
                  <p className="text-sm text-slate-600">
                    Wali Kelas: <strong className="text-blue-700">{activeStudent.wali_kelas_name}</strong>
                  </p>
                </div>
              </div>

              <a
                href={`https://wa.me/?text=${waMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-xs transition"
              >
                <MessageCircle className="w-5 h-5" />
                Hubungi Wali Kelas via WA
              </a>
            </div>

            <div className={`p-4 rounded-2xl border text-sm leading-relaxed ${statusBanner.box}`}>
              {statusBanner.desc}
            </div>

            {/* 3 Kotak Angka Besar: Positif/Prestasi, Pelanggaran, Skor Akhir */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-center space-y-1">
                <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                  <Award className="w-4 h-4 text-emerald-600" /> Poin Positif / Apresiasi &amp; Prestasi
                </div>
                <div className="text-3xl font-extrabold font-mono text-emerald-700">
                  +{activeStudent.total_positive_points} <span className="text-sm font-semibold">pt</span>
                </div>
                <div className="text-[11px] text-emerald-700">Kebaikan, prestasi lomba, hafalan &amp; organisasi</div>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 text-center space-y-1">
                <div className="inline-flex items-center gap-1 text-xs font-bold text-rose-800">
                  <TriangleAlert className="w-4 h-4 text-rose-600" /> Total Poin Pelanggaran
                </div>
                <div className="text-3xl font-extrabold font-mono text-rose-700">
                  -{activeStudent.total_violation_points} <span className="text-sm font-semibold">pt</span>
                </div>
                <div className="text-[11px] text-rose-700">Catatan pelanggaran tata tertib sekolah</div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900 text-white text-center space-y-1">
                <div className="text-xs font-bold text-slate-300">Skor Akhir Kedisiplinan (3 Tahun)</div>
                <div className="text-3xl font-extrabold font-mono">
                  {activeStudent.current_score} <span className="text-sm font-normal text-slate-400">/ 450</span>
                </div>
                <div className="text-[11px] text-slate-300">Semakin kecil angka ini (mendekati 0), semakin baik</div>
              </div>
            </div>
          </div>
        </section>

        {/* Histori Konseling & Komunikasi Sekolah */}
        {warnings.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 bg-blue-50 border-b border-blue-100">
              <h2 className="text-base font-extrabold text-blue-950">
                📋 Riwayat Pembinaan, Konseling &amp; Komunikasi Sekolah
              </h2>
              <p className="text-xs text-blue-800 mt-0.5">
                Catatan pendampingan oleh Wali Kelas dan Guru BK terhadap putra/putri Bapak/Ibu.
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {warnings.map((w) => (
                <div key={w.id} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      Tahap {w.stage}: {w.action_type}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">{formatDateTimeID(w.issued_at)}</span>
                  </div>
                  {w.notes && <p className="text-sm text-slate-700 leading-relaxed">{w.notes}</p>}
                  {w.follow_up_plan && (
                    <p className="text-xs font-semibold text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg inline-block">
                      Komitmen / Tindak Lanjut: {w.follow_up_plan}
                    </p>
                  )}
                  <div className="text-xs text-slate-500">Ditangani oleh: <strong>{w.issued_by_name}</strong></div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Riwayat Catatan Positif & Pelanggaran Lintas Tahun (Kelas X, XI, XII) */}
        <section className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                📖 Rincian Prestasi &amp; Catatan Anak (Masa Sekolah Kelas X – XII)
              </h2>
              <p className="text-xs text-slate-500">Rekam jejak tersimpan utuh selama 3 tahun masa belajar.</p>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs font-bold">
              {(["ALL", "X", "XI", "XII"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    gradeFilter === g ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {g === "ALL" ? "Semua Kelas" : `Kelas ${g}`}
                </button>
              ))}
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="text-base font-bold text-slate-800">Tidak Ada Catatan pada Jenjang Ini</div>
              <p className="text-sm text-slate-500">Putra/putri Bapak/Ibu dalam keadaan tertib dan baik.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredRecords.map((rec) => {
                const isPos = rec.record_type === "redemption";
                return (
                  <div key={rec.id} className="p-5 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg font-bold text-xs border ${
                            isPos
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-rose-50 text-rose-800 border-rose-200"
                          }`}
                        >
                          {isPos ? `🌟 PRESTASI / KEBAIKAN (+${rec.points} pt)` : `⚠️ PELANGGARAN (-${rec.points} pt)`}
                        </span>
                        {rec.grade_level_snapshot && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-bold">
                            Kelas {rec.grade_level_snapshot}
                          </span>
                        )}
                      </div>
                      <div className="text-base font-bold text-slate-900 pt-0.5">{rec.title_snapshot}</div>
                      {rec.notes && <p className="text-sm text-slate-600">{rec.notes}</p>}
                      <div className="text-xs text-slate-500">
                        Tanggal: {formatDateTimeID(rec.incident_at)} • Dicatat oleh: <strong>{rec.reported_by_name}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // === FORM MASUK MUDAH UNTUK ORANG TUA ===
  return (
    <div className="max-w-lg mx-auto py-4 space-y-5">
      {isGateUnlocked && (
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline">
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda Sekolah
        </Link>
      )}

      <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-smk-global-insan.jpg"
            alt="Logo SMK Global Insan"
            className="w-20 h-20 mx-auto object-contain"
          />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
            👨‍👩‍👦 Layanan Resmi Orang Tua / Wali Murid
          </span>
          <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
            Cek Poin &amp; Prestasi Anak
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Cukup masukkan <strong>NISN atau Nama Anak</strong> beserta <strong>4 Angka PIN Orang Tua</strong> dari Wali Kelas.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              1. NISN atau Nama Lengkap Anak
            </label>
            <input
              type="text"
              required
              value={nisnInput}
              onChange={(e) => setNisnInput(e.target.value)}
              placeholder="Contoh: Agam Alamsyah atau 3102560787"
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 outline-none text-base font-medium"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              2. PIN Khusus Orang Tua (4 Angka)
            </label>
            <div className="relative">
              <KeyRound className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Contoh: 0787"
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl border-2 border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 outline-none text-lg font-mono font-extrabold tracking-widest"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              *Tips: Bapak/Ibu juga dapat meminta <strong>Link WhatsApp Langsung</strong> kepada Wali Kelas agar terbuka otomatis tanpa mengetik.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={checking}
            className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-extrabold shadow-sm transition flex items-center justify-center gap-2"
          >
            <UserCheck className="w-5 h-5" />
            {checking ? "Membuka Data Anak..." : "Lihat Perkembangan Anak Saya"}
          </button>
        </form>

        {/* Akses Cepat Mode Demo agar Guru / Penguji Bisa Langsung Coba 1 Klik! */}
        {mode === "demo" && (
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="text-xs font-extrabold text-slate-700 flex items-center justify-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-500" />
              ⚡ Simulasi Cepat Akun Orang Tua (1-Klik Demo)
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleDemoStudent("3102560787", "0787")}
                className="w-full py-2.5 px-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-left text-xs font-bold text-emerald-950 transition flex items-center justify-between"
              >
                <span>👨‍👦 Masuk sbg Ortu: <strong>Agam Alamsyah</strong> (X TKJ)</span>
                <span className="font-mono bg-white px-2 py-0.5 rounded border border-emerald-200">PIN: 0787</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoStudent("0105757429", "7429")}
                className="w-full py-2.5 px-3.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-left text-xs font-bold text-blue-950 transition flex items-center justify-between"
              >
                <span>🏆 Masuk sbg Ortu: <strong>Febri Bintang</strong> (Juara LKS)</span>
                <span className="font-mono bg-white px-2 py-0.5 rounded border border-blue-200">PIN: 7429</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoStudent("0102484717", "4717")}
                className="w-full py-2.5 px-3.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-left text-xs font-bold text-rose-950 transition flex items-center justify-between"
              >
                <span>⚠️ Masuk sbg Ortu: <strong>Ananda Rizqi</strong> (Kasus SP 2)</span>
                <span className="font-mono bg-white px-2 py-0.5 rounded border border-rose-200">PIN: 4717</span>
              </button>
            </div>
          </div>
        )}

        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
          <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <span>
            <strong>Proteksi Anti-Bajak Siswa:</strong> Akun ini hanya memiliki izin lihat (Read-Only) untuk 1 siswa terkait. Pengubahan poin hanya bisa dilakukan oleh Guru &amp; terverifikasi Admin BK.
          </span>
        </div>
      </div>
    </div>
  );
}

export default function OrtuPortalPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Memuat Portal Orang Tua...</div>}>
      <OrtuPortalInner />
    </Suspense>
  );
}
