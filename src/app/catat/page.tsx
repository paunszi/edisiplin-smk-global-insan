"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  Trash2,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { getDisiplinStage } from "@/lib/disiplin";
import { compressImageFile } from "@/lib/image-compress";
import { Avatar } from "@/components/Avatar";
import type { RuleType } from "@/types/database";

function CatatFormInner() {
  const { user, loading, students, classes, rules, createPointRecordsBatch } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialMode: RuleType = searchParams.get("mode") === "redemption" ? "redemption" : "violation";
  const initialNisn = searchParams.get("nisn")?.trim() || "";

  const isAdmin = user?.role === "admin";
  const [recordType, setRecordType] = useState<RuleType>(initialMode);

  // === MULTI-STUDENT PICKER (BEBAS BUG AGAM -> MUKHLIS & DUKUNG 2-4+ SISWA BERSAMAAN) ===
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [studentSearch, setStudentSearch] = useState<string>("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [initializedFromUrl, setInitializedFromUrl] = useState(false);

  useEffect(() => {
    if (loading || initializedFromUrl) return;
    if (initialNisn) {
      const found = students.find((s) => s.nisn === initialNisn);
      if (found) {
        setSelectedStudentIds([found.id]);
      }
    }
    setInitializedFromUrl(true);
  }, [loading, initializedFromUrl, initialNisn, students]);

  // === 2-STEP RULE PICKER: 1. KATEGORI (RADIO PILL) -> 2. RINCIAN ITEM (RADIO CARD) ===
  const activeRules = useMemo(
    () => rules.filter((r) => r.is_active && r.type === recordType),
    [rules, recordType]
  );

  const categories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const r of activeRules) {
      if (!seen.has(r.category)) {
        seen.add(r.category);
        list.push(r.category);
      }
    }
    return list;
  }, [activeRules]);

  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedRuleId, setSelectedRuleId] = useState<string>("");
  const [customTitle, setCustomTitle] = useState("");
  const [customPoints, setCustomPoints] = useState<string>("15");
  const [notes, setNotes] = useState("");
  const [incidentAt, setIncidentAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Sinkronkan kategori aktif & item pertama saat tab Pelanggaran / Positif berganti
  const effectiveCategory =
    selectedCategory === "CUSTOM"
      ? "CUSTOM"
      : categories.includes(selectedCategory)
      ? selectedCategory
      : categories[0] || "CUSTOM";

  const rulesInCategory = useMemo(
    () => (effectiveCategory === "CUSTOM" ? [] : activeRules.filter((r) => r.category === effectiveCategory)),
    [activeRules, effectiveCategory]
  );

  const isCustom = effectiveCategory === "CUSTOM";
  const chosenRule = isCustom
    ? null
    : rulesInCategory.find((r) => r.id === selectedRuleId) || rulesInCategory[0] || null;

  const activeStudentsList = useMemo(() => students.filter((s) => s.is_active), [students]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return activeStudentsList.filter((s) => {
      if (classFilter !== "ALL" && s.class_name !== classFilter) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.class_name.toLowerCase().includes(q)
      );
    });
  }, [activeStudentsList, classFilter, studentSearch]);

  const selectedStudents = useMemo(
    () =>
      selectedStudentIds
        .map((id) => students.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [selectedStudentIds, students]
  );

  const toggleStudent = (id: string) => {
    setFormError("");
    setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Memuat formulir...</div>;
  if (!user) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
        <h1 className="text-base font-bold text-slate-900">Akses Khusus Guru &amp; Admin/BK</h1>
        <p className="text-xs text-slate-500">Login terlebih dahulu untuk mencatat pelanggaran atau poin apresiasi/penebusan.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold">
          Login Sekarang
        </Link>
      </div>
    );
  }

  const deltaPoints = isCustom ? Math.max(0, parseInt(customPoints, 10) || 0) : chosenRule?.points ?? 0;
  const isInstantOut = !isCustom && recordType === "violation" && Boolean(chosenRule?.is_instant_out);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError("");
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { blob, dataUrl } = await compressImageFile(file);
      setPhotoBlob(blob);
      setPhotoPreview(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Gagal memproses gambar.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (selectedStudents.length === 0) {
      setFormError("Mohon pilih minimal 1 siswa terlebih dahulu (ketik nama lalu klik centang pada nama siswa).");
      return;
    }
    if (isCustom && !customTitle.trim()) {
      setFormError("Nama alasan kustom wajib diisi.");
      return;
    }
    if (isCustom && deltaPoints <= 0) {
      setFormError("Jumlah poin kustom harus lebih dari 0.");
      return;
    }
    if (!isCustom && !chosenRule) {
      setFormError("Pilih salah satu rincian aturan terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    const res = await createPointRecordsBatch(selectedStudentIds, {
      rule_id: isCustom ? null : chosenRule?.id || null,
      record_type: recordType,
      custom_title: isCustom ? customTitle.trim() : null,
      category_snapshot: isCustom
        ? recordType === "violation"
          ? "Alasan Kustom"
          : "Apresiasi / Penebusan Kustom"
        : chosenRule?.category || "Umum",
      title_snapshot: isCustom ? customTitle.trim() : chosenRule?.title || "Catatan Poin",
      points: deltaPoints,
      is_instant_out: isInstantOut,
      notes: notes.trim() || null,
      evidence_file: photoBlob,
      evidence_data_url: photoPreview,
      incident_at: new Date(incidentAt).toISOString(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || "Gagal menyimpan catatan.");
      return;
    }

    const countLabel =
      res.count === 1 ? selectedStudents[0]?.full_name || "1 siswa" : `${res.count} siswa sekaligus`;
    setSuccessMsg(
      isAdmin
        ? `Berhasil! Catatan poin untuk ${countLabel} telah disimpan dan langsung diterapkan.`
        : `Berhasil! Usulan catatan poin untuk ${countLabel} telah dikirim ke antrean Verifikasi BK.`
    );
    setTimeout(() => {
      if (isAdmin && selectedStudents.length === 1) {
        router.push(`/siswa/${selectedStudents[0].nisn}`);
      } else {
        router.push("/dashboard");
      }
    }, 1000);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Dashboard
      </Link>

      {/* Header & Mode Switcher (Bisa Pelanggaran maupun Poin Positif/Apresiasi) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg md:text-xl font-extrabold text-slate-900">
            {recordType === "violation"
              ? "Catat Pelanggaran Siswa (-)"
              : "Beri Poin Positif / Apresiasi / Tebus (+)"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAdmin
              ? "Input Admin/BK langsung berstatus Disetujui. Bisa pilih 1 atau beberapa siswa sekaligus!"
              : "Input Guru mudah & cepat (bisa 1 atau 2–4+ siswa bersamaan), masuk ke Verifikasi BK."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
            <button
              type="button"
              onClick={() => {
                setRecordType("violation");
                setSelectedCategory("");
                setSelectedRuleId("");
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
                recordType === "violation" ? "bg-rose-600 text-white shadow-xs" : "text-slate-600 hover:bg-white"
              }`}
            >
              ⚠️ Pelanggaran (-)
            </button>
            <button
              type="button"
              onClick={() => {
                setRecordType("redemption");
                setSelectedCategory("");
                setSelectedRuleId("");
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
                recordType === "redemption" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600 hover:bg-white"
              }`}
            >
              🌟 Apresiasi / Tebus (+)
            </button>
          </div>

          {!isAdmin && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
              <Clock className="w-3.5 h-3.5" />
              Verifikasi BK
            </span>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 text-xs font-bold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ================= LANGKAH 1: PILIH 1 ATAU BEBERAPA SISWA SEKALIGUS ================= */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-700" />
                1. Pilih Siswa (Bisa Pilih 1 atau 2–4+ Siswa Bersamaan)
              </h2>
              <p className="text-xs text-slate-500">
                Ketik nama/NISN atau pilih kelas, lalu <strong>klik nama siswa</strong> untuk mencentang.
              </p>
            </div>
            {selectedStudents.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedStudentIds([])}
                className="text-xs font-bold text-rose-600 hover:underline"
              >
                Kosongkan Pilihan ({selectedStudents.length})
              </button>
            )}
          </div>

          {/* Kotak Siswa yang Sudah Terpilih (Akurat 100%, Tidak Mungkin Tertukar!) */}
          <div
            className={`p-3.5 rounded-xl border-2 ${
              selectedStudents.length > 0
                ? "border-blue-200 bg-blue-50/50"
                : "border-dashed border-amber-300 bg-amber-50/40"
            }`}
          >
            {selectedStudents.length === 0 ? (
              <div className="text-xs font-semibold text-amber-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-amber-600 shrink-0" />
                Belum ada siswa dipilih. Silakan cari dan klik nama siswa di daftar bawah ini.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold text-blue-900 uppercase tracking-wide">
                  ✅ Siswa Terpilih ({selectedStudents.length} Orang):
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedStudents.map((s) => (
                    <div
                      key={s.id}
                      className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl bg-white border border-blue-300 shadow-2xs text-xs"
                    >
                      <Avatar name={s.full_name} src={s.avatar_url} size="sm" />
                      <div>
                        <div className="font-bold text-slate-900 leading-tight">{s.full_name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {s.class_name} • Skor: {s.current_score}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleStudent(s.id)}
                        className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                        title="Batal pilih siswa ini"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Filter Kelas & Pencarian Cepat */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Ketik nama siswa (contoh: Agam, Febri, Abdul) atau NISN..."
                className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-xs font-medium"
              />
              {studentSearch && (
                <button
                  type="button"
                  onClick={() => setStudentSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              <option value="ALL">Semua Kelas ({activeStudentsList.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.name}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Daftar Kartu Siswa Klik Mudah (Maks tinggi scrollable rapi) */}
          <div className="border border-slate-200 rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100 bg-slate-50/40">
            {filteredStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada nama siswa yang cocok dengan pencarian <strong>&ldquo;{studentSearch}&rdquo;</strong>.
              </div>
            ) : (
              filteredStudents.slice(0, 35).map((s) => {
                const checked = selectedStudentIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleStudent(s.id)}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition ${
                      checked ? "bg-blue-50/90 hover:bg-blue-100/70" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                          checked ? "bg-blue-700 border-blue-700 text-white" : "border-slate-300 bg-white"
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <Avatar name={s.full_name} src={s.avatar_url} size="sm" />
                      <div>
                        <div className="text-xs font-bold text-slate-900">{s.full_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {s.class_name} • NISN: {s.nisn}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      {s.total_positive_points > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                          +{s.total_positive_points}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">
                        Skor: {s.current_score}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* ================= LANGKAH 2: SUB-KATEGORI RADIO PILLS -> ITEM DETAIL RADIO ================= */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              2. Pilih Kategori Terlebih Dahulu, Lalu Klik Rincian Poin
            </h2>
            <p className="text-xs text-slate-500">
              Dikelompokkan per sub-kategori agar Bapak/Ibu Guru tidak pusing mencari dari daftar panjang.
            </p>
          </div>

          {/* 2A: Radio Pills Kategori */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-700">2A. Pilih Sub-Kategori:</div>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = effectiveCategory === cat;
                const count = activeRules.filter((r) => r.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      const first = activeRules.find((r) => r.category === cat);
                      if (first) setSelectedRuleId(first.id);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
                      active
                        ? recordType === "violation"
                          ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                          : "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                        active ? "border-white" : "border-slate-400"
                      }`}
                    >
                      {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                    {cat}
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? "bg-white/20" : "bg-slate-200 text-slate-600"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedCategory("CUSTOM")}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
                  isCustom
                    ? "bg-blue-700 text-white border-blue-700 shadow-xs"
                    : "bg-blue-50/60 text-blue-800 border-blue-200 hover:bg-blue-100"
                }`}
              >
                ✏️ Lainnya (Tulis Sendiri)
              </button>
            </div>
          </div>

          {/* 2B: Rincian Item dalam Sub-Kategori (Radio Cards Mudah Diklik) */}
          {!isCustom ? (
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold text-slate-700">
                2B. Pilih Rincian dalam Kategori &ldquo;{effectiveCategory}&rdquo;:
              </div>
              <div className="grid grid-cols-1 gap-2">
                {rulesInCategory.map((r) => {
                  const isSelected = chosenRule?.id === r.id;
                  return (
                    <label
                      key={r.id}
                      onClick={() => setSelectedRuleId(r.id)}
                      className={`p-3.5 rounded-xl border-2 cursor-pointer flex items-center justify-between gap-3 transition ${
                        isSelected
                          ? recordType === "violation"
                            ? "border-rose-500 bg-rose-50/60"
                            : "border-emerald-500 bg-emerald-50/60"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="ruleItem"
                          checked={isSelected}
                          onChange={() => setSelectedRuleId(r.id)}
                          className="w-4 h-4 accent-blue-700 shrink-0"
                        />
                        <span className="text-xs sm:text-sm font-bold text-slate-900">{r.title}</span>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold shrink-0 border ${
                          r.is_instant_out
                            ? "bg-rose-600 text-white border-rose-600"
                            : recordType === "violation"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {r.is_instant_out
                          ? "INSTANT OUT"
                          : recordType === "violation"
                          ? `-${r.points} pt (Pelanggaran)`
                          : `+${r.points} pt (Apresiasi)`}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl border-2 border-blue-200 bg-blue-50/50 space-y-3">
              <div className="text-xs font-bold text-blue-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Mode Alasan Kustom (Tulis Sendiri)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan / Alasan Kustom *</label>
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder={
                      recordType === "violation"
                        ? "Contoh: Bermain game di HP saat praktik lab"
                        : "Contoh: Membantu dokumentasi acara sekolah dengan sangat baik"
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isAdmin ? "Bobot Poin *" : "Usulan Poin *"}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="Contoh: 15"
                    value={customPoints}
                    onChange={(e) => setCustomPoints(e.target.value.replace(/[^0-9]/g, ""))}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white font-mono text-xs font-bold focus:border-blue-600 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Simulasi Skor untuk Seluruh Siswa Terpilih */}
          {selectedStudents.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                {recordType === "violation" ? (
                  <TriangleAlert className="w-4 h-4 text-rose-600" />
                ) : (
                  <Award className="w-4 h-4 text-emerald-600" />
                )}
                Simulasi Perubahan Skor ({selectedStudents.length} Siswa){!isAdmin ? " — bila disetujui BK:" : ":"}
              </div>
              <div className="divide-y divide-slate-200/80">
                {selectedStudents.map((stu) => {
                  const proj = isInstantOut
                    ? 450
                    : recordType === "violation"
                    ? stu.current_score + deltaPoints
                    : Math.max(0, stu.current_score - deltaPoints);
                  const nextSt = getDisiplinStage(proj, isInstantOut || stu.has_instant_out);
                  return (
                    <div key={stu.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {stu.full_name} <span className="text-slate-500 font-normal">({stu.class_name})</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">
                          {stu.current_score} &rarr;{" "}
                          <span className={recordType === "violation" ? "text-rose-600" : "text-emerald-600"}>
                            {isInstantOut ? "INSTANT OUT (450)" : proj}
                          </span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                          {nextSt.shortLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ================= LANGKAH 3: TANGGAL, FOTO BUKTI & KRONOLOGI ================= */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">3. Tanggal &amp; Waktu</label>
              <input
                type="datetime-local"
                value={incidentAt}
                onChange={(e) => setIncidentAt(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1.5">
                4. Foto Bukti / Sertifikat / Kegiatan <span className="font-normal text-slate-500">(Opsional)</span>
              </label>
              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs text-slate-600 transition">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Camera className="w-4 h-4 text-slate-500" />
                  {photoPreview ? "Ganti Foto..." : "Upload / Ambil Foto..."}
                </span>
                <span className="text-[11px] font-mono text-slate-400">Auto-kompres</span>
                <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
              </label>
              {photoError && <p className="text-[11px] text-rose-600 mt-1">{photoError}</p>}
            </div>
          </div>

          {photoPreview && (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoPreview} alt="Preview bukti" className="w-full max-h-56 object-contain" />
              <button
                type="button"
                onClick={() => {
                  setPhotoBlob(null);
                  setPhotoPreview(null);
                }}
                className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold shadow"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hapus Foto
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              5. Catatan / Kronologi Singkat <span className="font-normal text-slate-500">(Opsional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                recordType === "violation"
                  ? "Contoh: Terlambat masuk gerbang bersama-sama pukul 07.20 WIB..."
                  : "Contoh: Melaksanakan kerja bakti musholla / meraih prestasi lomba..."
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-xs"
            />
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Link href="/dashboard" className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700">
              Batal
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className={`px-6 py-3 rounded-xl text-white text-xs font-extrabold transition disabled:opacity-50 shadow-sm ${
                recordType === "violation" ? "bg-blue-700 hover:bg-blue-800" : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {submitting
                ? "Menyimpan..."
                : isAdmin
                ? `Simpan Poin (${selectedStudents.length || 0} Siswa)`
                : `Kirim ke BK (${selectedStudents.length || 0} Siswa)`}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}

export default function CatatPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Memuat formulir...</div>}>
      <CatatFormInner />
    </Suspense>
  );
}
