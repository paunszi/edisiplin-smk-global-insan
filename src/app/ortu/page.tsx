"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, LogOut, MessageCircle } from "lucide-react";
import { useApp } from "@/lib/store";
import { formatDateTimeID, getDisiplinStage } from "@/lib/disiplin";
import { getStudentPin } from "@/lib/seed-data";
import { Avatar } from "@/components/Avatar";
import type { GradeLevel, PointRecord, StudentWithScore, WarningLog } from "@/types/database";

const DEMO_SAMPLE_NISNS = ["3102560787", "0105757429", "0102484717"];

function OrtuPortalInner() {
  const { loading, mode, students, isGateUnlocked, verifyParentAccess } = useApp();
  const searchParams = useSearchParams();

  const [nisnInput, setNisnInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const [activeStudent, setActiveStudent] = useState<StudentWithScore | null>(null);
  const [records, setRecords] = useState<PointRecord[]>([]);
  const [warnings, setWarnings] = useState<WarningLog[]>([]);
  const [gradeFilter, setGradeFilter] = useState<"ALL" | GradeLevel>("ALL");

  const demoSamples = useMemo(
    () =>
      DEMO_SAMPLE_NISNS.map((n) => students.find((s) => s.nisn === n)).filter(
        (s): s is StudentWithScore => Boolean(s)
      ),
    [students]
  );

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
      setError(res.error || "Data tidak ditemukan atau PIN tidak sesuai.");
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
    return <div className="p-10 text-center text-xs text-slate-500">Memuat halaman...</div>;
  }

  // === TAMPILAN RAPOR KEDISIPLINAN ANAK (READ-ONLY) ===
  if (activeStudent) {
    const stage = getDisiplinStage(activeStudent.current_score, activeStudent.has_instant_out);
    const filteredRecords =
      gradeFilter === "ALL"
        ? records
        : records.filter((r) => (r.grade_level_snapshot || activeStudent.grade_level) === gradeFilter);

    const statusBadge =
      stage.tone === "danger"
        ? "bg-rose-50 text-rose-700 border-rose-200"
        : stage.tone === "warn"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-emerald-50 text-emerald-700 border-emerald-200";

    const waMessage = encodeURIComponent(
      `Assalamualaikum Bapak/Ibu Wali Kelas ${activeStudent.class_name} (${activeStudent.wali_kelas_name}), saya Orang Tua/Wali dari ${activeStudent.full_name} (NISN: ${activeStudent.nisn}). Saya ingin berkoordinasi mengenai perkembangan kedisiplinan anak saya.`
    );

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Portal Orang Tua / Wali Murid • <span className="font-semibold text-slate-700">Akses Hanya Baca (Read-Only)</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveStudent(null);
              setNisnInput("");
              setPinInput("");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>

        {/* Kartu Profil Siswa */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Avatar name={activeStudent.full_name} src={activeStudent.avatar_url} size="lg" />
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg md:text-xl font-bold text-slate-900">{activeStudent.full_name}</h1>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadge}`}>
                    {stage.fullLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  NISN: <span className="font-mono text-slate-700">{activeStudent.nisn}</span> • Kelas:{" "}
                  <strong className="text-slate-800">{activeStudent.class_name}</strong> • Wali Kelas:{" "}
                  <strong className="text-slate-800">{activeStudent.wali_kelas_name}</strong>
                </p>
                <p className="text-xs text-slate-600 pt-0.5">{stage.description}</p>
              </div>
            </div>

            <a
              href={`https://wa.me/?text=${waMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Hubungi Wali Kelas (WA)
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Poin Positif / Apresiasi</div>
              <div className="text-xl font-bold font-mono text-emerald-700 mt-0.5">
                +{activeStudent.total_positive_points} pt
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Prestasi, organisasi &amp; penebusan</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Total Poin Pelanggaran</div>
              <div className="text-xl font-bold font-mono text-rose-700 mt-0.5">
                -{activeStudent.total_violation_points} pt
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Akumulasi catatan tata tertib</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Skor Akhir Saat Ini</div>
              <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                {activeStudent.current_score} <span className="text-xs font-normal text-slate-400">/ 450</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Semakin mendekati 0 semakin baik</div>
            </div>
          </div>
        </section>

        {/* Riwayat Pembinaan / Konseling Sekolah */}
        {warnings.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">Riwayat Pembinaan &amp; Komunikasi Sekolah</h2>
            </div>
            <div className="divide-y divide-slate-200">
              {warnings.map((w) => (
                <div key={w.id} className="p-4 md:p-5 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      Tahap {w.stage} — {w.action_type}
                    </span>
                    <span className="text-slate-500">{formatDateTimeID(w.issued_at)}</span>
                  </div>
                  {w.notes && <p className="text-slate-600 leading-relaxed">{w.notes}</p>}
                  {w.follow_up_plan && (
                    <p className="text-slate-700 font-medium pt-0.5">
                      Tindak lanjut: {w.follow_up_plan}
                    </p>
                  )}
                  <div className="text-[11px] text-slate-400">Pembina: {w.issued_by_name}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Rincian Catatan Siswa */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Riwayat Catatan Poin Siswa</h2>
              <p className="text-[11px] text-slate-500">Rekam jejak tersimpan selama masa belajar Kelas X hingga XII.</p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
              {(["ALL", "X", "XI", "XII"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    gradeFilter === g ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {g === "ALL" ? "Semua" : `Kelas ${g}`}
                </button>
              ))}
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Tidak ada catatan pada filter kelas ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredRecords.map((rec) => {
                const isPos = rec.record_type === "redemption";
                return (
                  <div key={rec.id} className="p-4 md:p-5 space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-bold border ${
                          isPos
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {isPos ? `+${rec.points} pt` : `-${rec.points} pt`}
                      </span>
                      {rec.grade_level_snapshot && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                          Kelas {rec.grade_level_snapshot}
                        </span>
                      )}
                      <span className="text-sm font-bold text-slate-900">{rec.title_snapshot}</span>
                    </div>
                    {rec.notes && <p className="text-slate-600">{rec.notes}</p>}
                    <div className="text-[11px] text-slate-400">
                      {formatDateTimeID(rec.incident_at)} • Dicatat oleh {rec.reported_by_name}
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

  // === FORM MASUK BERSIH & SEDERHANA UNTUK ORANG TUA ===
  return (
    <div className="max-w-md mx-auto py-4 space-y-4">
      {isGateUnlocked && (
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Beranda
        </Link>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-smk-global-insan.jpg"
            alt="Logo SMK Global Insan Tangerang"
            className="w-16 h-16 mx-auto object-contain"
          />
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-slate-900">Portal Orang Tua / Wali</h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Masukkan NISN atau nama siswa beserta 4 digit PIN yang diberikan oleh Wali Kelas.
            </p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              NISN atau Nama Lengkap Siswa
            </label>
            <input
              type="text"
              required
              value={nisnInput}
              onChange={(e) => setNisnInput(e.target.value)}
              placeholder="Masukkan NISN atau nama lengkap"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              PIN Orang Tua (4 Digit)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
              placeholder="Masukkan 4 angka PIN"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              PIN diperoleh dari Wali Kelas (atau buka langsung melalui tautan WhatsApp dari Wali Kelas).
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={checking}
            className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold transition disabled:opacity-50"
          >
            {checking ? "Memeriksa..." : "Lihat Riwayat Siswa"}
          </button>
        </form>

        {mode === "demo" && demoSamples.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="text-[11px] font-semibold text-slate-500">
              Contoh akun untuk pengujian demo:
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {demoSamples.map((s) => {
                const pin = getStudentPin(s);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleDemoStudent(s.nisn, pin)}
                    className="w-full px-3 py-2 bg-white hover:bg-slate-50 flex items-center justify-between text-left text-xs transition"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">{s.full_name}</span>
                      <span className="text-slate-500 ml-1.5">• {s.class_name}</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-slate-600">
                      <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">PIN {pin}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OrtuPortalPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-slate-500">Memuat halaman...</div>}>
      <OrtuPortalInner />
    </Suspense>
  );
}
