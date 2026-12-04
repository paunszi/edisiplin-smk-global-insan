"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ClipboardPlus,
  Clock,
  Download,
  FileText,
  Filter,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { formatDateTimeID, getDisiplinStage } from "@/lib/disiplin";
import { compressImageFile } from "@/lib/image-compress";
import { loadXlsxLibrary } from "@/lib/excel-parser";
import { Avatar } from "@/components/Avatar";
import { EvidenceModal } from "@/components/EvidenceModal";
import { PrintSpModal } from "@/components/PrintSpModal";
import { RejectRecordModal } from "@/components/RejectRecordModal";
import type { PointRecord, StudentWithScore } from "@/types/database";

export default function DashboardPage() {
  const { user, loading, students, classes, records, warningLogs, verifyPointRecord, cancelPendingRecord, voidPointRecord, updateStaff } = useApp();
  const [adminTab, setAdminTab] = useState<"verify" | "alerts" | "history">("verify");
  const [evidenceRec, setEvidenceRec] = useState<PointRecord | null>(null);
  const [spStudent, setSpStudent] = useState<StudentWithScore | null>(null);
  const [rejectingRec, setRejectingRec] = useState<PointRecord | null>(null);
  const [voidingRecId, setVoidingRecId] = useState<string | null>(null);
  const [pointOverrides, setPointOverrides] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const guruFileRef = React.useRef<HTMLInputElement | null>(null);

  // Filter Riwayat Harian & Tanggal Kustom (Admin)
  const [periodFilter, setPeriodFilter] = useState<"today" | "week" | "month" | "all" | "custom">("today");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [historyClassFilter, setHistoryClassFilter] = useState("ALL");
  const [historyTypeFilter, setHistoryTypeFilter] = useState<"all" | "violation" | "redemption">("all");
  const [historyStatusFilter, setHistoryStatusFilter] = useState<"all" | "approved" | "pending" | "rejected" | "voided">("all");
  const [historySearch, setHistorySearch] = useState("");

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const pendingRecords = useMemo(() => records.filter((r) => r.status === "pending"), [records]);
  const alertStudents = useMemo(
    () =>
      students
        .filter((s) => s.current_score >= 50 || s.has_instant_out)
        .sort((a, b) => (b.has_instant_out ? 999 : b.current_score) - (a.has_instant_out ? 999 : a.current_score)),
    [students]
  );

  const todayRecordsCount = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 24 * 60 * 60 * 1000 - 1;
    return records.filter((r) => {
      const t = new Date(r.incident_at || r.created_at).getTime();
      return t >= todayStart && t <= todayEnd;
    }).length;
  }, [records]);

  const filteredHistoryRecords = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 24 * 60 * 60 * 1000 - 1;
    const weekStart = todayStart - 6 * 24 * 60 * 60 * 1000;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return records
      .filter((rec) => {
        const recTime = new Date(rec.incident_at || rec.created_at).getTime();

        if (periodFilter === "today") {
          if (recTime < todayStart || recTime > todayEnd) return false;
        } else if (periodFilter === "week") {
          if (recTime < weekStart || recTime > todayEnd) return false;
        } else if (periodFilter === "month") {
          if (recTime < monthStart || recTime > todayEnd) return false;
        } else if (periodFilter === "custom") {
          if (customStartDate) {
            const start = new Date(`${customStartDate}T00:00:00`).getTime();
            if (recTime < start) return false;
          }
          if (customEndDate) {
            const end = new Date(`${customEndDate}T23:59:59`).getTime();
            if (recTime > end) return false;
          }
        }

        const stu = studentMap.get(rec.student_id);
        if (historyClassFilter !== "ALL" && stu?.class_name !== historyClassFilter) {
          return false;
        }

        if (historyTypeFilter !== "all" && rec.record_type !== historyTypeFilter) {
          return false;
        }

        if (historyStatusFilter !== "all" && rec.status !== historyStatusFilter) {
          return false;
        }

        if (historySearch.trim()) {
          const q = historySearch.trim().toLowerCase();
          const matchName = stu?.full_name?.toLowerCase().includes(q);
          const matchNisn = stu?.nisn?.includes(q);
          const matchTitle = rec.title_snapshot?.toLowerCase().includes(q);
          const matchReporter = rec.reported_by_name?.toLowerCase().includes(q);
          if (!matchName && !matchNisn && !matchTitle && !matchReporter) return false;
        }

        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.incident_at || b.created_at).getTime() -
          new Date(a.incident_at || a.created_at).getTime()
      );
  }, [
    records,
    periodFilter,
    customStartDate,
    customEndDate,
    historyClassFilter,
    historyTypeFilter,
    historyStatusFilter,
    historySearch,
    studentMap,
  ]);

  const historyMetrics = useMemo(() => {
    let violationPts = 0;
    let redemptionPts = 0;
    for (const r of filteredHistoryRecords) {
      if (r.status === "approved") {
        if (r.record_type === "violation") violationPts += r.points;
        else if (r.record_type === "redemption") redemptionPts += r.points;
      }
    }
    return { violationPts, redemptionPts };
  }, [filteredHistoryRecords]);

  const exportHistoryExcel = async () => {
    if (filteredHistoryRecords.length === 0) {
      alert("Tidak ada data pada periode ini untuk diekspor.");
      return;
    }
    const headers = [
      "Waktu Kejadian",
      "NISN",
      "Nama Siswa",
      "Kelas",
      "Tipe",
      "Kategori",
      "Pelanggaran / Penebusan",
      "Poin",
      "Pelapor",
      "Status",
      "Alasan / Catatan Status",
    ];
    const rows = filteredHistoryRecords.map((r) => {
      const stu = studentMap.get(r.student_id);
      return [
        r.incident_at?.replace("T", " ").slice(0, 16) || "-",
        stu?.nisn || "-",
        stu?.full_name || "-",
        stu?.class_name || "-",
        r.record_type === "violation" ? "Pelanggaran (+)" : "Penebusan (-)",
        r.category_snapshot || "-",
        r.title_snapshot || "-",
        r.points,
        r.reported_by_name || "-",
        r.status,
        r.status_reason || r.notes || "-",
      ];
    });

    try {
      const XLSX = await loadXlsxLibrary();
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws["!cols"] = [
        { wch: 18 },
        { wch: 14 },
        { wch: 28 },
        { wch: 12 },
        { wch: 16 },
        { wch: 20 },
        { wch: 35 },
        { wch: 8 },
        { wch: 22 },
        { wch: 12 },
        { wch: 30 },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Rekap Kedisiplinan");
      XLSX.writeFile(wb, `Rekap_Kedisiplinan_SMK_Global_Insan_${periodFilter}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `rekap-disiplin-${periodFilter}-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Memuat dashboard...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
        <h1 className="text-base font-bold text-slate-900">Akses Khusus Guru &amp; Admin/BK</h1>
        <p className="text-xs text-slate-500">Silakan login terlebih dahulu untuk membuka dashboard pengelolaan poin.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold">
          Ke Halaman Login
        </Link>
      </div>
    );
  }

  const handleApprove = async (rec: PointRecord) => {
    setBusyId(rec.id);
    const pts = pointOverrides[rec.id] ?? rec.points;
    await verifyPointRecord(rec.id, "approved", pts);
    setBusyId(null);
  };

  const handleReject = (rec: PointRecord) => {
    setRejectingRec(rec);
  };

  const confirmReject = async (reason: string) => {
    if (!rejectingRec) return;
    setBusyId(rejectingRec.id);
    await verifyPointRecord(rejectingRec.id, "rejected", undefined, reason || "Ditolak oleh Guru BK");
    setBusyId(null);
    setRejectingRec(null);
  };

  const handleCancelReport = async (recordId: string) => {
    const ok = window.confirm(
      "Apakah Anda yakin ingin membatalkan laporan ini?\n\nLaporan yang dibatalkan tidak akan diproses oleh Guru BK. Gunakan ini jika terdapat kesalahan input data."
    );
    if (!ok) return;
    setBusyId(recordId);
    const res = await cancelPendingRecord(recordId, "Dibatalkan oleh Pelapor (Guru)");
    setBusyId(null);
    if (!res.ok) {
      alert(res.error || "Gagal membatalkan laporan.");
    }
  };

  const handleVoidApproved = (recordId: string) => {
    setVoidingRecId(recordId);
  };

  const confirmVoid = async (reason: string) => {
    if (!voidingRecId) return;
    setBusyId(voidingRecId);
    const res = await voidPointRecord(voidingRecId, reason.trim());
    setBusyId(null);
    setVoidingRecId(null);
    if (!res.ok) {
      alert(res.error || "Gagal membatalkan catatan.");
    }
  };

  // === GURU DASHBOARD ===
  if (user.role === "guru") {
    const myReports = records.filter((r) => r.reported_by === user.id || r.reported_by_name === user.full_name);
    const waliStudents = user.wali_class
      ? students.filter((s) => s.class_name === user.wali_class).sort((a, b) => b.current_score - a.current_score)
      : students.slice(0, 10);

    const handleGuruPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const { blob, dataUrl } = await compressImageFile(file, 480, 0.78);
        await updateStaff(user.id, { avatar_file: blob, avatar_data_url: dataUrl });
      } finally {
        e.target.value = "";
      }
    };

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <Avatar
              name={user.full_name}
              src={user.avatar_url}
              size="lg"
              variant="staff"
              editable
              onEditClick={() => guruFileRef.current?.click()}
            />
            <input ref={guruFileRef} type="file" accept="image/*" onChange={handleGuruPhoto} className="hidden" />
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">Halo, {user.full_name}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {user.wali_class ? `Wali Kelas ${user.wali_class}` : "Guru Mata Pelajaran"} • Klik ikon kamera pada foto untuk mengubah foto profil Anda.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/catat?mode=violation"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-xs transition"
            >
              <ClipboardPlus className="w-4 h-4" />
              + Lapor Pelanggaran
            </Link>
            <Link
              href="/catat?mode=redemption"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-xs transition"
            >
              <Sparkles className="w-4 h-4" />
              🌟 + Beri Poin Apresiasi
            </Link>
          </div>
        </div>

        {/* Status Laporan Guru */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Status Laporan yang Anda Kirim</h2>
            <span className="text-xs text-slate-500">{myReports.length} laporan</span>
          </div>
          {myReports.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Belum ada laporan yang Anda kirim.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {myReports.slice(0, 10).map((r) => {
                const stu = studentMap.get(r.student_id);
                const statusBadge =
                  r.status === "pending"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : r.status === "approved"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200";
                const statusText =
                  r.status === "pending"
                    ? "Menunggu Verifikasi BK"
                    : r.status === "approved"
                    ? "Disetujui BK"
                    : r.status === "rejected"
                    ? "Ditolak BK"
                    : "Dibatalkan (Void)";
                return (
                  <div key={r.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {stu?.full_name || "Siswa"}{" "}
                        <span className="font-normal text-slate-500">({stu?.class_name})</span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {r.title_snapshot} •{" "}
                        <span
                          className={`font-mono font-bold ${
                            r.record_type === "redemption" ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {r.record_type === "redemption" ? `🌟 +${r.points} pt (Apresiasi)` : `-${r.points} pt`}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTimeID(r.incident_at)}
                        {r.status_reason ? ` • Catatan BK: ${r.status_reason}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadge}`}>
                        {statusText}
                      </span>
                      {r.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => handleCancelReport(r.id)}
                          disabled={busyId === r.id}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition disabled:opacity-50"
                          title="Batalkan laporan ini jika salah input data"
                        >
                          {busyId === r.id ? "Memproses..." : "Batalkan"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Wali Kelas Watchlist */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {user.wali_class ? `Pantauan Siswa Kelas ${user.wali_class}` : "Pantauan Siswa"}
            </h2>
            <Link href="/siswa" className="text-xs font-semibold text-blue-700 hover:underline">
              Lihat Semua 93 Siswa &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {waliStudents.map((s) => {
              const st = getDisiplinStage(s.current_score, s.has_instant_out);
              const badge =
                st.tone === "danger"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : st.tone === "warn"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200";
              return (
                <Link key={s.id} href={`/siswa/${s.nisn}`} className="px-5 py-3 flex items-center justify-between hover:bg-slate-50 transition">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={s.full_name} src={s.avatar_url} size="sm" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">{s.full_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{s.nisn}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {s.total_positive_points > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[11px] font-bold">
                        +{s.total_positive_points}
                      </span>
                    )}
                    {s.total_violation_points > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-mono text-[11px] font-bold">
                        -{s.total_violation_points}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge}`}>{st.shortLabel}</span>
                    <span className="font-mono text-xs font-bold text-slate-900">Skor: {s.current_score}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // === ADMIN / GURU BK DASHBOARD ===
  const spStudentsCount = alertStudents.filter((s) => s.current_score >= 200 || s.has_instant_out).length;
  const totalSchoolPositivePts = students.reduce((acc, s) => acc + s.total_positive_points, 0);
  const totalSchoolViolationPts = students.reduce((acc, s) => acc + s.total_violation_points, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Dashboard Admin / Guru BK</h1>
          <p className="text-xs text-slate-500">Verifikasi laporan guru, kelola penebusan poin, dan tindak lanjuti ambang SP1/SP2.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/catat?mode=violation"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 transition"
          >
            <ClipboardPlus className="w-4 h-4" />
            + Catat Pelanggaran
          </Link>
          <Link
            href="/catat?mode=redemption"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
          >
            <Sparkles className="w-4 h-4" />
            - Tebus / Prestasi
          </Link>
        </div>
      </div>

      {/* 6 KPI Cards (Termasuk Sum Poin Positif / Apresiasi Sekolah) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          onClick={() => setAdminTab("verify")}
          className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-amber-300 shadow-xs transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Menunggu BK</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{pendingRecords.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Usulan Guru</div>
        </button>

        <button
          onClick={() => {
            setAdminTab("history");
            setPeriodFilter("all");
            setHistoryTypeFilter("redemption");
          }}
          className="text-left p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 hover:border-emerald-400 shadow-xs transition"
        >
          <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold">
            <span>Sum Positif (+)</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">+{totalSchoolPositivePts}</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">Apresiasi &amp; Prestasi</div>
        </button>

        <button
          onClick={() => {
            setAdminTab("history");
            setPeriodFilter("all");
            setHistoryTypeFilter("violation");
          }}
          className="text-left p-4 rounded-2xl bg-rose-50/50 border border-rose-200 hover:border-rose-400 shadow-xs transition"
        >
          <div className="flex items-center justify-between text-xs text-rose-800 font-semibold">
            <span>Sum Negatif (-)</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">-{totalSchoolViolationPts}</div>
          <div className="text-[11px] text-rose-700 mt-0.5">Total Pelanggaran</div>
        </button>

        <button
          onClick={() => setAdminTab("alerts")}
          className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-rose-300 shadow-xs transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Butuh SP / OUT</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{spStudentsCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Skor &ge; 200 atau OUT</div>
        </button>

        <button
          onClick={() => setAdminTab("alerts")}
          className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-blue-300 shadow-xs transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pembinaan 1–2</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{alertStudents.length - spStudentsCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Skor 50–199 poin</div>
        </button>

        <Link href="/siswa" className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-blue-300 shadow-xs transition">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Siswa</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{students.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Riwayat Hari Ini: {todayRecordsCount}</div>
        </Link>
      </div>

      {/* Main Queue Panel */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAdminTab("verify")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              adminTab === "verify" ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            Antrean Verifikasi BK ({pendingRecords.length})
          </button>
          <button
            onClick={() => setAdminTab("alerts")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              adminTab === "alerts" ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            Antrean Disiplin Positif / SP ({alertStudents.length})
          </button>
          <button
            onClick={() => setAdminTab("history")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              adminTab === "history" ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            Riwayat Harian &amp; Filter Pendataan ({filteredHistoryRecords.length})
          </button>
        </div>

        {adminTab === "verify" ? (
          pendingRecords.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <div className="text-sm font-bold text-slate-800">Semua Laporan Guru Sudah Diverifikasi!</div>
              <p className="text-xs text-slate-500">Tidak ada antrean yang menunggu tindakan BK saat ini.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {pendingRecords.map((rec) => {
                const stu = studentMap.get(rec.student_id);
                const editedPts = pointOverrides[rec.id] ?? rec.points;
                return (
                  <div key={rec.id} className="p-4 md:p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-xs font-bold border ${
                            rec.record_type === "redemption"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {rec.is_instant_out
                            ? "INSTANT OUT"
                            : rec.record_type === "redemption"
                            ? `🌟 +${editedPts} pt (Apresiasi)`
                            : `-${editedPts} pt (Pelanggaran)`}
                        </span>
                        <Link href={`/siswa/${stu?.nisn || ""}`} className="text-sm font-bold text-slate-900 hover:underline">
                          {stu?.full_name || "Siswa"} ({stu?.class_name})
                        </Link>
                        {!rec.rule_id && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                            Alasan Kustom
                          </span>
                        )}
                      </div>

                      <div className="text-xs font-semibold text-slate-800">{rec.title_snapshot}</div>
                      {rec.notes && <p className="text-xs text-slate-600">{rec.notes}</p>}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                        <span>{formatDateTimeID(rec.incident_at)}</span>
                        <span>Pelapor: <strong>{rec.reported_by_name}</strong></span>
                        {rec.evidence_url ? (
                          <button
                            onClick={() => setEvidenceRec(rec)}
                            className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                          >
                            <Camera className="w-3.5 h-3.5" /> Lihat Foto Bukti
                          </button>
                        ) : (
                          <span>Tanpa lampiran foto</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!rec.rule_id && !rec.is_instant_out && (
                        <div className="flex items-center gap-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                          <span className="text-slate-500">Poin:</span>
                          <input
                            type="number"
                            min={1}
                            max={450}
                            value={editedPts}
                            onChange={(e) =>
                              setPointOverrides((prev) => ({
                                ...prev,
                                [rec.id]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="w-14 px-1.5 py-0.5 rounded border border-slate-300 bg-white font-mono text-xs font-bold"
                          />
                        </div>
                      )}
                      <button
                        disabled={busyId === rec.id}
                        onClick={() => handleApprove(rec)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Setujui
                      </button>
                      <button
                        disabled={busyId === rec.id}
                        onClick={() => handleReject(rec)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Tolak
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : adminTab === "alerts" ? (
          alertStudents.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">Belum ada siswa yang menyentuh ambang &ge; 50 poin.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {alertStudents.map((s) => {
                const st = getDisiplinStage(s.current_score, s.has_instant_out);
                const stuWarnCount = warningLogs.filter((w) => w.student_id === s.id).length;
                const badge =
                  st.tone === "danger"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-amber-50 text-amber-800 border-amber-200";
                return (
                  <div key={s.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.full_name} src={s.avatar_url} size="md" />
                      <div>
                        <Link href={`/siswa/${s.nisn}`} className="text-sm font-bold text-slate-900 hover:underline">
                          {s.full_name} <span className="text-xs font-normal text-slate-500">• {s.class_name}</span>
                        </Link>
                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>Pembina: <strong>{st.pembina}</strong></span>
                          <span>• Positif: <strong className="text-emerald-700 font-mono">+{s.total_positive_points}</strong></span>
                          <span>• Negatif: <strong className="text-rose-700 font-mono">-{s.total_violation_points}</strong></span>
                          <span>• Skor: <strong className="text-slate-900 font-mono">{s.current_score}/450</strong></span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {stuWarnCount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold">
                          <ClipboardCheck className="w-3 h-3" /> {stuWarnCount} Histori Aksi
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                          Belum Ada Konseling
                        </span>
                      )}
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge}`}>{st.fullLabel}</span>
                      <button
                        onClick={() => setSpStudent(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-50"
                      >
                        <Printer className="w-3.5 h-3.5" /> Cetak SP
                      </button>
                      <Link
                        href={`/siswa/${s.nisn}`}
                        className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
                      >
                        Konseling &amp; Detail
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-4 p-4 md:p-5">
            {/* Filter Toolbar */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1 mr-1">
                    <Calendar className="w-3.5 h-3.5 text-blue-700" /> Periode:
                  </span>
                  {(
                    [
                      { key: "today", label: "Hari Ini" },
                      { key: "week", label: "Minggu Ini" },
                      { key: "month", label: "Bulan Ini" },
                      { key: "all", label: "Semua" },
                      { key: "custom", label: "Setting Tanggal Sendiri" },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setPeriodFilter(p.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        periodFilter === p.key
                          ? "bg-blue-700 text-white shadow-xs"
                          : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={exportHistoryExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-xs"
                  title="Unduh rekap data riwayat ke file Excel (.xlsx)"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export Excel Laporan
                </button>
              </div>

              {/* Custom Date Inputs if selected */}
              {periodFilter === "custom" && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs text-slate-700">
                    <span className="font-semibold">Dari Tanggal:</span>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-700">
                    <span className="font-semibold">Sampai Tanggal:</span>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                  {(customStartDate || customEndDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomStartDate("");
                        setCustomEndDate("");
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800 underline"
                    >
                      Reset Tanggal
                    </button>
                  )}
                </div>
              )}

              {/* Search & Select Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
                {/* Search query */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Cari siswa / NISN / alasan / guru..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs placeholder:text-slate-400 focus:outline-blue-600"
                  />
                </div>

                {/* Class Filter */}
                <select
                  value={historyClassFilter}
                  onChange={(e) => setHistoryClassFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:outline-blue-600"
                >
                  <option value="ALL">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {/* Type Filter */}
                <select
                  value={historyTypeFilter}
                  onChange={(e) => setHistoryTypeFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:outline-blue-600"
                >
                  <option value="all">Semua Jenis (Pelanggaran &amp; Penebusan)</option>
                  <option value="violation">Pelanggaran Saja (+)</option>
                  <option value="redemption">Penebusan Saja (-)</option>
                </select>

                {/* Status Filter */}
                <select
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:outline-blue-600"
                >
                  <option value="all">Semua Status</option>
                  <option value="approved">Disetujui BK</option>
                  <option value="pending">Menunggu Verifikasi BK</option>
                  <option value="rejected">Ditolak BK</option>
                  <option value="voided">Dihapus / Dibatalkan</option>
                </select>
              </div>
            </div>

            {/* Metrics Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 bg-blue-50/70 border border-blue-200/70 rounded-xl text-xs">
              <div className="flex flex-wrap items-center gap-4 text-slate-700">
                <span>
                  Total Kejadian: <strong className="font-mono text-slate-900">{filteredHistoryRecords.length}</strong>
                </span>
                <span>
                  Sum Positif (Apresiasi/Tebus): <strong className="font-mono text-emerald-600">+{historyMetrics.redemptionPts} pt</strong>
                </span>
                <span>
                  Sum Negatif (Pelanggaran): <strong className="font-mono text-rose-600">-{historyMetrics.violationPts} pt</strong>
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Periode aktif: <strong>{periodFilter === "today" ? "Hari ini" : periodFilter === "week" ? "Minggu ini" : periodFilter === "month" ? "Bulan ini" : periodFilter === "custom" ? "Rentang khusus" : "Semua waktu"}</strong>
              </div>
            </div>

            {/* List / Table of Records */}
            {filteredHistoryRecords.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
                Tidak ada riwayat pelanggaran atau penebusan yang cocok dengan filter tanggal/kategori yang dipilih.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 bg-white rounded-xl border border-slate-200 overflow-hidden">
                {filteredHistoryRecords.map((r) => {
                  const stu = studentMap.get(r.student_id);
                  const isViolation = r.record_type === "violation";
                  const statusBadge =
                    r.status === "approved"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : r.status === "pending"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : r.status === "rejected"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-slate-100 text-slate-600 border-slate-300";

                  const statusLabel =
                    r.status === "approved"
                      ? "Disetujui"
                      : r.status === "pending"
                      ? "Menunggu BK"
                      : r.status === "rejected"
                      ? "Ditolak"
                      : "Dibatalkan";

                  return (
                    <div key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3 hover:bg-slate-50/70 transition">
                      <div className="space-y-1 flex-1 min-w-[260px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-xs font-bold border ${
                              isViolation
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {r.is_instant_out ? "INSTANT OUT" : `${isViolation ? "+" : "-"}${r.points} pt`}
                          </span>
                          <Link href={`/siswa/${stu?.nisn || ""}`} className="text-sm font-bold text-slate-900 hover:underline">
                            {stu?.full_name || "Siswa"}
                          </Link>
                          <span className="text-xs text-slate-500">({stu?.class_name || "-"})</span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusBadge}`}>
                            {statusLabel}
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-slate-800">
                          {r.title_snapshot}
                          <span className="font-normal text-slate-500 ml-1.5">• Kategori: {r.category_snapshot}</span>
                        </div>

                        {r.notes && <p className="text-xs text-slate-600 italic">"{r.notes}"</p>}

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                          <span>Waktu: <strong>{formatDateTimeID(r.incident_at || r.created_at)}</strong></span>
                          <span>Pelapor: <strong>{r.reported_by_name}</strong></span>
                          {r.verified_by_name && <span>Verifikator: <strong>{r.verified_by_name}</strong></span>}
                          {r.evidence_url ? (
                            <button
                              type="button"
                              onClick={() => setEvidenceRec(r)}
                              className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                            >
                              <Camera className="w-3.5 h-3.5" /> Foto Bukti
                            </button>
                          ) : (
                            <span className="text-slate-400">Tanpa foto</span>
                          )}
                          {r.status_reason && (
                            <span className="text-rose-600">Catatan: {r.status_reason}</span>
                          )}
                        </div>
                      </div>

                      {/* Admin Quick Actions */}
                      <div className="flex items-center gap-1.5">
                        {r.status === "approved" && (
                          <button
                            type="button"
                            onClick={() => handleVoidApproved(r.id)}
                            disabled={busyId === r.id}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 transition"
                            title="Hapus / batalkan catatan poin ini jika salah input"
                          >
                            Hapus / Batalkan
                          </button>
                        )}
                        {r.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprove(r)}
                              disabled={busyId === r.id}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(r)}
                              disabled={busyId === r.id}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {evidenceRec && <EvidenceModal record={evidenceRec} onClose={() => setEvidenceRec(null)} />}
      {spStudent && (
        <PrintSpModal
          student={spStudent}
          approvedRecords={records.filter((r) => r.student_id === spStudent.id && r.status === "approved")}
          onClose={() => setSpStudent(null)}
        />
      )}
      {rejectingRec && (
        <RejectRecordModal
          open={!!rejectingRec}
          mode="reject"
          studentName={studentMap.get(rejectingRec.student_id)?.full_name}
          studentClass={studentMap.get(rejectingRec.student_id)?.class_name}
          recordTitle={rejectingRec.title_snapshot}
          points={rejectingRec.points}
          recordType={rejectingRec.record_type}
          reportedBy={rejectingRec.reported_by_name}
          loading={busyId === rejectingRec.id}
          onClose={() => setRejectingRec(null)}
          onConfirm={confirmReject}
        />
      )}
      {voidingRecId && (() => {
        const vr = records.find((r) => r.id === voidingRecId);
        if (!vr) return null;
        return (
          <RejectRecordModal
            open={!!voidingRecId}
            mode="void"
            studentName={studentMap.get(vr.student_id)?.full_name}
            studentClass={studentMap.get(vr.student_id)?.class_name}
            recordTitle={vr.title_snapshot}
            points={vr.points}
            recordType={vr.record_type}
            reportedBy={vr.reported_by_name}
            loading={busyId === voidingRecId}
            onClose={() => setVoidingRecId(null)}
            onConfirm={confirmVoid}
          />
        );
      })()}
    </div>
  );
}
