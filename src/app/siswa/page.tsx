"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Camera, CheckCircle2, Download, FileSpreadsheet, GraduationCap, MessageCircle, Pencil, Plus, Search, Shuffle, Trash2, Upload, X } from "lucide-react";
import { useApp } from "@/lib/store";
import { getStudentPin } from "@/lib/seed-data";
import { getDisiplinStage } from "@/lib/disiplin";
import { compressImageFile } from "@/lib/image-compress";
import { Avatar } from "@/components/Avatar";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { loadXlsxLibrary, parseAttendanceText, parseExcelOrCsvFile, toTitleCase, type ParsedStudentItem } from "@/lib/excel-parser";
import type { StudentWithScore } from "@/types/database";

export default function SiswaListPage() {
  const router = useRouter();
  const { user, loading, students, classes, addStudent, updateStudent, deleteStudent, clearAllStudents, promoteAcademicYear, importStudentsBulk, newStudentIds } = useApp();
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [showInactive, setShowInactive] = useState(false);
  const [importResult, setImportResult] = useState("");

  // Import Modal (Excel file & Paste text) state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importTab, setImportTab] = useState<"file" | "paste">("file");
  const [pastedText, setPastedText] = useState("");
  const [previewStudents, setPreviewStudents] = useState<ParsedStudentItem[]>([]);
  const [previewClasses, setPreviewClasses] = useState<string[]>([]);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState("");

  // Clear All Students (Tahun Ajaran Baru) Modal state
  const [clearAllModalOpen, setClearAllModalOpen] = useState(false);
  const [academicTab, setAcademicTab] = useState<"promote" | "clear">("promote");
  const [resetPointsOnPromote, setResetPointsOnPromote] = useState(false);
  const [confirmKeyword, setConfirmKeyword] = useState("");
  const [clearing, setClearing] = useState(false);
  const [clearErr, setClearErr] = useState("");

  // Add / Edit Student Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentWithScore | null>(null);
  const [formNisn, setFormNisn] = useState("");
  const [formNis, setFormNis] = useState("");
  const [formName, setFormName] = useState("");
  const [formGender, setFormGender] = useState<"L" | "P">("L");
  const [formClassId, setFormClassId] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formPin, setFormPin] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [formPhotoBlob, setFormPhotoBlob] = useState<Blob | null>(null);
  const [formPhotoPreview, setFormPhotoPreview] = useState<string | null>(null);
  const [clearPhoto, setClearPhoto] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [saving, setSaving] = useState(false);

  // Confirm Delete Modal state
  const [deleteTarget, setDeleteTarget] = useState<StudentWithScore | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (!showInactive && !s.is_active) return false;
        if (classFilter !== "ALL" && s.class_name !== classFilter) return false;
        if (stageFilter === "AMAN" && (s.current_score >= 50 || s.has_instant_out)) return false;
        if (stageFilter === "PEMBINAAN" && (s.current_score < 50 || s.current_score >= 200 || s.has_instant_out)) return false;
        if (stageFilter === "SP" && s.current_score < 200 && !s.has_instant_out) return false;
        if (q && !s.full_name.toLowerCase().includes(q) && !s.nisn.includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.current_score - a.current_score || a.full_name.localeCompare(b.full_name));
  }, [students, search, classFilter, stageFilter, showInactive]);

  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Memuat data siswa...</div>;
  if (!user) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
        <h1 className="text-base font-bold text-slate-900">Direktori Lengkap Khusus Guru &amp; Admin</h1>
        <p className="text-xs text-slate-500">Untuk mencari siswa sebagai Tamu/Orang Tua, gunakan pencarian di Beranda.</p>
        <div className="flex justify-center gap-2">
          <Link href="/" className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Beranda</Link>
          <Link href="/login" className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold">Login Staff</Link>
        </div>
      </div>
    );
  }

  const openAddModal = () => {
    setEditingStudent(null);
    setFormNisn("");
    setFormNis("");
    setFormName("");
    setFormGender("L");
    setFormClassId(classes[0]?.id || "");
    setFormPhone("");
    setFormPin("");
    setFormActive(true);
    setFormPhotoBlob(null);
    setFormPhotoPreview(null);
    setClearPhoto(false);
    setFormErr("");
    setModalOpen(true);
  };

  const openEditModal = (s: StudentWithScore) => {
    setEditingStudent(s);
    setFormNisn(s.nisn);
    setFormNis(s.nis || "");
    setFormName(s.full_name);
    setFormGender(s.gender);
    setFormClassId(s.class_id);
    setFormPhone(s.parent_phone_wa || "");
    setFormPin(getStudentPin(s));
    setFormActive(s.is_active);
    setFormPhotoBlob(null);
    setFormPhotoPreview(s.avatar_url);
    setClearPhoto(false);
    setFormErr("");
    setModalOpen(true);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { blob, dataUrl } = await compressImageFile(file, 480, 0.78);
      setFormPhotoBlob(blob);
      setFormPhotoPreview(dataUrl);
      setClearPhoto(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : "Gagal memproses foto.");
    }
  };

  const handleDeleteStudent = (s: StudentWithScore) => {
    setDeleteErr("");
    setDeleteTarget(s);
  };

  const confirmDeleteStudent = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteErr("");
    const res = await deleteStudent(deleteTarget.id);
    setDeleting(false);
    if (!res.ok) {
      setDeleteErr(res.error || "Gagal menghapus siswa.");
      return;
    }
    setDeleteTarget(null);
    setModalOpen(false);
  };

  const shareParentWa = (s: StudentWithScore) => {
    const pin = getStudentPin(s);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const magicLink = `${origin}/ortu?nisn=${encodeURIComponent(s.nisn)}&pin=${encodeURIComponent(pin)}`;
    const text = `Assalamualaikum Bapak/Ibu Orang Tua/Wali dari ${s.full_name} (Kelas ${s.class_name}).\n\nBerikut tautan resmi untuk memantau Poin Prestasi & Kedisiplinan putra/putri Bapak/Ibu di SMK Global Insan:\n${magicLink}\n\nData Akses Manual:\nNISN: ${s.nisn}\nPIN Orang Tua: ${pin}`;
    const cleanPhone = (s.parent_phone_wa || "").replace(/\D/g, "").replace(/^0/, "62");
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const exportStudentPinsExcel = async () => {
    if (filtered.length === 0) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const headers = [
      "NISN",
      "Nama Lengkap Siswa",
      "Kelas",
      "Wali Kelas",
      "PIN Orang Tua (4 Digit)",
      "Poin Apresiasi (+)",
      "Poin Pelanggaran (-)",
      "Skor Akhir",
      "Link Akses Langsung Ortu",
    ];
    const rows = filtered.map((s) => {
      const pin = getStudentPin(s);
      return [
        s.nisn,
        s.full_name,
        s.class_name,
        s.wali_kelas_name,
        pin,
        s.total_positive_points,
        s.total_violation_points,
        s.current_score,
        `${origin}/ortu?nisn=${s.nisn}&pin=${pin}`,
      ];
    });
    try {
      const XLSX = await loadXlsxLibrary();
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws["!cols"] = [
        { wch: 14 },
        { wch: 28 },
        { wch: 10 },
        { wch: 22 },
        { wch: 18 },
        { wch: 16 },
        { wch: 18 },
        { wch: 12 },
        { wch: 48 },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Daftar PIN Ortu");
      XLSX.writeFile(wb, `Daftar_Siswa_dan_PIN_Ortu_${classFilter === "ALL" ? "Semua_Kelas" : classFilter}.xlsx`);
    } catch {
      alert("Gagal mengekspor file Excel.");
    }
  };

  const handleExecutePromote = async () => {
    setClearing(true);
    setClearErr("");
    const res = await promoteAcademicYear({ resetPoints: resetPointsOnPromote });
    setClearing(false);
    if (!res.ok) {
      setClearErr(res.error || "Gagal memproses kenaikan kelas.");
      return;
    }
    setClearAllModalOpen(false);
    setImportResult(
      resetPointsOnPromote
        ? `Sukses Tahun Ajaran Baru! ${res.countPromoted} siswa naik kelas, ${res.countGraduated} siswa lulus. Poin aktif di-reset mulai 0 poin dan riwayat lama tetap tersimpan.`
        : `Sukses Tahun Ajaran Baru! ${res.countPromoted} siswa naik kelas (X->XI, XI->XII), ${res.countGraduated} siswa lulus. Poin tahun sebelumnya DIWARISKAN untuk akumulasi masa sekolah 3–4 tahun.`
    );
  };

  const handleExecuteClearAll = async () => {
    if (confirmKeyword.trim() !== "KOSONGKAN") return;
    setClearing(true);
    setClearErr("");
    const res = await clearAllStudents();
    setClearing(false);
    if (!res.ok) {
      setClearErr(res.error || "Gagal mengosongkan data siswa.");
      return;
    }
    setClearAllModalOpen(false);
    setImportResult("Seluruh data siswa & riwayat berhasil dikosongkan untuk persiapan Tahun Ajaran Baru.");
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr("");
    setSaving(true);

    if (editingStudent) {
      const res = await updateStudent(editingStudent.id, {
        nisn: formNisn,
        nis: formNis || null,
        full_name: formName,
        gender: formGender,
        class_id: formClassId || classes[0]?.id,
        parent_phone_wa: formPhone || null,
        parent_pin: formPin || null,
        is_active: formActive,
        avatar_file: formPhotoBlob,
        avatar_data_url: formPhotoBlob ? formPhotoPreview : undefined,
        clear_avatar: clearPhoto,
      });
      setSaving(false);
      if (!res.ok) {
        setFormErr(res.error || "Gagal menyimpan perubahan.");
        return;
      }
    } else {
      const res = await addStudent({
        nisn: formNisn,
        nis: formNis || null,
        full_name: formName,
        gender: formGender,
        class_id: formClassId || classes[0]?.id,
        parent_phone_wa: formPhone || null,
        parent_pin: formPin || null,
        avatar_file: formPhotoBlob,
        avatar_data_url: formPhotoPreview,
      });
      setSaving(false);
      if (!res.ok) {
        setFormErr(res.error || "Gagal menambah siswa.");
        return;
      }
    }

    setModalOpen(false);
  };

  const handlePasteChange = (text: string) => {
    setPastedText(text);
    setImportError("");
    if (!text.trim()) {
      setPreviewStudents([]);
      setPreviewClasses([]);
      return;
    }
    const res = parseAttendanceText(text, classes);
    setPreviewStudents(res.students);
    setPreviewClasses(res.classesDetected);
    if (res.students.length === 0) {
      setImportError("Belum ada data siswa yang terdeteksi dari teks yang ditempelkan. Pastikan memuat kolom NISN dan Nama.");
    }
  };

  const handleModalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLoading(true);
    setImportError("");
    try {
      const res = await parseExcelOrCsvFile(file, classes);
      if (res.students.length === 0) {
        setImportError("Tidak ada data siswa yang valid terdeteksi dalam file.");
      } else {
        setPreviewStudents(res.students);
        setPreviewClasses(res.classesDetected);
      }
    } catch (err) {
      setImportError(`Gagal membaca file: ${err instanceof Error ? err.message : "Format tidak didukung"}`);
    } finally {
      setImportLoading(false);
      e.target.value = "";
    }
  };

  const handleExecuteImport = async () => {
    if (previewStudents.length === 0) return;
    setImportLoading(true);
    setImportError("");
    const res = await importStudentsBulk(previewStudents);
    setImportLoading(false);
    setImportModalOpen(false);
    setImportResult(`Import sukses: ${res.added} siswa baru berhasil dimasukkan ke sistem (${previewClasses.length} rombel)!`);
    setPreviewStudents([]);
    setPreviewClasses([]);
    setPastedText("");
  };

  const activeTotal = students.filter((s) => s.is_active).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Daftar Siswa ({activeTotal} Aktif)</h1>
          <p className="text-xs text-slate-500">Kelola siswa lintas tahun ajaran — foto placeholder otomatis siap diganti oleh Admin/Guru.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportStudentPinsExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Unduh daftar siswa beserta 4 digit PIN Orang Tua untuk dibagikan Wali Kelas"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            Export Daftar &amp; PIN Ortu
          </button>
          {user.role === "admin" && (
            <>
              <button
                onClick={() => {
                  setAcademicTab("promote");
                  setConfirmKeyword("");
                  setClearErr("");
                  setClearAllModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
                title="Kenaikan kelas tahun ajaran baru atau opsi kosongkan siswa"
              >
                <GraduationCap className="w-4 h-4 text-slate-600" />
                Tahun Ajaran Baru
              </button>
              <button
                onClick={() => {
                  setImportError("");
                  setPreviewStudents([]);
                  setPreviewClasses([]);
                  setPastedText("");
                  setImportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                Import Excel
              </button>
              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
              >
                <Plus className="w-4 h-4" />
                Tambah Siswa
              </button>
            </>
          )}
        </div>
      </div>

      {importResult && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between">
          <span>{importResult}</span>
          <button onClick={() => setImportResult("")} className="text-emerald-700"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-2.5 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau NISN siswa..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs outline-none"
          />
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
        >
          <option value="ALL">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.name}>{c.name} — {c.wali_kelas_name}</option>
          ))}
        </select>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
        >
          <option value="ALL">Semua Status</option>
          <option value="SP">Butuh SP1 / SP2 / OUT (&ge;200)</option>
          <option value="PEMBINAAN">Pembinaan Wali / BK (50–199)</option>
          <option value="AMAN">Tertib / Aman (&lt;50)</option>
        </select>

        {user.role === "admin" && (
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer ml-1">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
            Tampilkan Alumni/Nonaktif
          </label>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Siswa / NISN</th>
                <th className="px-4 py-3 font-semibold">Kelas</th>
                <th className="px-4 py-3 font-semibold">Wali Kelas</th>
                <th className="px-3 py-3 font-semibold text-center">PIN Ortu</th>
                <th className="px-3 py-3 font-semibold text-center text-emerald-700">+ Apresiasi</th>
                <th className="px-3 py-3 font-semibold text-center text-rose-700">- Pelanggaran</th>
                <th className="px-4 py-3 font-semibold text-right">Skor Akhir</th>
                <th className="px-4 py-3 font-semibold">Tahapan</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((s) => {
                const st = getDisiplinStage(s.current_score, s.has_instant_out);
                const badge =
                  st.tone === "danger"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : st.tone === "warn"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200";
                return (
                  <tr
                    key={s.id}
                    onClick={() => router.push(`/siswa/${s.nisn}`)}
                    className={`group hover:bg-blue-50/60 cursor-pointer transition ${!s.is_active ? "opacity-55 bg-slate-50" : ""}`}
                    title={`Klik untuk membuka profil & riwayat lengkap ${s.full_name}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={s.full_name} src={s.avatar_url} size="sm" />
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-blue-700 transition inline-flex items-center gap-1.5 flex-wrap">
                            {s.full_name}
                            {newStudentIds.includes(s.id) && (
                              <span className="px-1.5 py-0.2 rounded-md bg-emerald-500 text-white font-black text-[10px] tracking-wider animate-pulse">
                                NEW
                              </span>
                            )}
                            {!s.is_active && <span className="px-1.5 py-0.2 rounded bg-slate-200 text-slate-600 text-[10px]">Nonaktif</span>}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">{s.nisn} • {s.gender}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{s.class_name}</td>
                    <td className="px-4 py-3 text-slate-600">{s.wali_kelas_name}</td>
                    <td className="px-3 py-3 text-center">
                      <span
                        title="PIN unik Orang Tua (dibuat otomatis oleh sistem, dapat diubah Admin)"
                        className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono font-semibold text-slate-700 text-[11px]"
                      >
                        {getStudentPin(s)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {s.total_positive_points > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono font-bold text-emerald-700">
                          +{s.total_positive_points}
                        </span>
                      ) : (
                        <span className="text-slate-300 font-mono">0</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {s.total_violation_points > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 font-mono font-bold text-rose-700">
                          -{s.total_violation_points}
                        </span>
                      ) : (
                        <span className="text-slate-300 font-mono">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-extrabold text-slate-900">{s.current_score}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge}`}>
                        {st.shortLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => shareParentWa(s)}
                          title={`Kirim tautan & PIN Ortu (${getStudentPin(s)}) via WhatsApp`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-emerald-700 hover:border-emerald-200 font-semibold text-[11px] transition"
                        >
                          <MessageCircle className="w-3 h-3" /> WA Ortu
                        </button>
                        {user.role === "admin" ? (
                          <>
                            <button
                              onClick={() => openEditModal(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-blue-700 hover:border-blue-200 font-semibold transition"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(s)}
                              title={`Hapus ${s.full_name}`}
                              className="inline-flex items-center p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <div className="inline-flex items-center text-slate-400 group-hover:text-blue-600 transition pl-1">
                            <ArrowRight className="w-4 h-4 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSaveStudent}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {editingStudent ? `Edit Siswa — ${editingStudent.full_name}` : "Tambah Siswa Baru"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-500" /></button>
            </div>

            {/* Profile Photo Picker */}
            <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <Avatar name={formName || "Siswa Baru"} src={formPhotoPreview} size="lg" />
              <div className="space-y-1.5 flex-1">
                <div className="text-xs font-bold text-slate-800">Foto Profil Siswa <span className="font-normal text-slate-500">(Opsional)</span></div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    {formPhotoPreview ? "Ganti Foto" : "Upload Foto"}
                    <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                  </label>
                  {formPhotoPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormPhotoBlob(null);
                        setFormPhotoPreview(null);
                        setClearPhoto(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Placeholder
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">NISN (10 Digit) *</label>
                <input required value={formNisn} onChange={(e) => setFormNisn(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Nama Lengkap *</label>
                <input required value={formName} onChange={(e) => setFormName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kelas *</label>
                  <select value={formClassId} onChange={(e) => setFormClassId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jenis Kelamin</label>
                  <select value={formGender} onChange={(e) => setFormGender(e.target.value as "L" | "P")} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">NIS (Opsional)</label>
                  <input value={formNis} onChange={(e) => setFormNis(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">WA Ortu</label>
                  <input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="08..." className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">PIN Ortu (4 Digit)</label>
                  <div className="flex gap-1">
                    <input
                      value={formPin}
                      onChange={(e) => setFormPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Otomatis"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setFormPin(String(Math.floor(1000 + Math.random() * 9000)))}
                      title="Buat 4 digit PIN acak baru"
                      className="px-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {editingStudent && (
                <label className="flex items-center gap-2 pt-1 font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={formActive} onChange={(e) => setFormActive(e.target.checked)} />
                  Siswa Aktif (hapus centang jika sudah lulus / pindah)
                </label>
              )}

              {formErr && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold">{formErr}</div>}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {editingStudent ? (
                <button
                  type="button"
                  onClick={() => handleDeleteStudent(editingStudent)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-bold disabled:opacity-50">
                  {saving ? "Menyimpan..." : editingStudent ? "Simpan Perubahan" : "Simpan Siswa"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title="HAPUS SISWA?"
          targetName={deleteTarget.full_name}
          targetSub={`NISN: ${deleteTarget.nisn} • ${deleteTarget.class_name}`}
          targetAvatar={deleteTarget.avatar_url}
          variant="student"
          description="Data siswa beserta seluruh riwayat poin dan surat peringatannya akan dihapus permanen dan tidak bisa dikembalikan."
          tip='Jika siswa sudah lulus atau pindah dan ingin riwayat tetap tersimpan, cukup Edit lalu nonaktifkan centang "Siswa Aktif".'
          loading={deleting}
          error={deleteErr}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteStudent}
        />
      )}

      {clearAllModalOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !clearing && setClearAllModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 md:p-7 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Pengelolaan Tahun Ajaran Baru
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Pilih mekanisme pergantian tahun ajaran untuk seluruh siswa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setClearAllModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Action Selection Tabs */}
            <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
              <button
                type="button"
                onClick={() => setAcademicTab("promote")}
                className={`flex-1 py-2 rounded-lg font-bold text-center transition ${
                  academicTab === "promote"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Naikkan Kelas (Disarankan)
              </button>
              <button
                type="button"
                onClick={() => setAcademicTab("clear")}
                className={`flex-1 py-2 rounded-lg font-bold text-center transition ${
                  academicTab === "clear"
                    ? "bg-white text-rose-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Kosongkan / Hapus Semua
              </button>
            </div>

            {academicTab === "promote" ? (
              <div className="space-y-3.5">
                <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-indigo-950 space-y-2 leading-relaxed">
                    <div className="font-bold flex items-center gap-1.5 text-indigo-900">
                      <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                      Ketentuan Kenaikan Kelas &amp; Masa Berlaku Poin 3–4 Tahun:
                    </div>
                    <ul className="list-disc list-inside space-y-1.5 text-[11px] text-indigo-900">
                      <li>
                        <strong>Kelas X naik ke Kelas XI</strong> (otomatis disesuaikan ke rombel kelas XI sesuai jurusannya).
                      </li>
                      <li>
                        <strong>Kelas XI naik ke Kelas XII</strong> (otomatis disesuaikan ke rombel kelas XII).
                      </li>
                      <li>
                        <strong>Kelas XII dinyatakan Lulus</strong> (status menjadi Alumni / Nonaktif).
                      </li>
                    </ul>

                    <div className="pt-2 space-y-2">
                      <label
                        onClick={() => setResetPointsOnPromote(false)}
                        className={`p-2.5 rounded-xl border flex items-start gap-2 cursor-pointer ${
                          !resetPointsOnPromote ? "bg-emerald-100/80 border-emerald-400 text-emerald-950" : "bg-white border-slate-200 text-slate-700"
                        }`}
                      >
                        <input
                          type="radio"
                          checked={!resetPointsOnPromote}
                          onChange={() => setResetPointsOnPromote(false)}
                          className="mt-0.5"
                        />
                        <div>
                          <div className="font-bold text-[11px]">
                            Wariskan &amp; Akumulasi Poin ke Tahun Berikutnya (Standar 3–4 Tahun)
                          </div>
                          <div className="text-[10px] opacity-90">
                            Poin pelanggaran &amp; prestasi Kelas X–XI diwariskan berlanjut ke kelas di atasnya sebagai bahan pertimbangan kebijakan sekolah.
                          </div>
                        </div>
                      </label>

                      <label
                        onClick={() => setResetPointsOnPromote(true)}
                        className={`p-2.5 rounded-xl border flex items-start gap-2 cursor-pointer ${
                          resetPointsOnPromote ? "bg-amber-100/80 border-amber-400 text-amber-950" : "bg-white border-slate-200 text-slate-700"
                        }`}
                      >
                        <input
                          type="radio"
                          checked={resetPointsOnPromote}
                          onChange={() => setResetPointsOnPromote(true)}
                          className="mt-0.5"
                        />
                        <div>
                          <div className="font-bold text-[11px]">
                            Putihkan Skor Tahun Aktif ke 0 (Riwayat Lama Tetap Tersimpan)
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                {clearErr && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                    {clearErr}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={() => setClearAllModalOpen(false)}
                    className="py-2.5 px-4 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={handleExecutePromote}
                    className="py-2.5 px-4 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 disabled:opacity-40 shadow-md shadow-indigo-600/20"
                  >
                    {clearing ? "Memproses..." : "Konfirmasi Naikkan Kelas"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-left space-y-2 text-rose-950 leading-relaxed">
                  <p className="font-bold text-rose-900">Perhatian Reset Bersih:</p>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-rose-800">
                    <li>Seluruh data siswa aktif/nonaktif ({students.length} siswa) akan <strong>DIHAPUS BERSIH</strong>.</li>
                    <li>Seluruh riwayat poin dan buku pelanggaran akan <strong>DIRESET TOTAL</strong>.</li>
                    <li>Daftar kelas dan akun Guru/Admin <strong>tetap aman tersimpan</strong>.</li>
                  </ul>
                </div>

                <div className="space-y-1.5 text-left">
                  <label className="block font-bold text-slate-700">
                    Ketik kata <span className="font-mono text-red-600 select-all font-black">KOSONGKAN</span> untuk konfirmasi:
                  </label>
                  <input
                    type="text"
                    value={confirmKeyword}
                    onChange={(e) => setConfirmKeyword(e.target.value)}
                    placeholder="Ketik KOSONGKAN di sini..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-mono font-bold tracking-wider text-center focus:border-red-600 outline-none"
                  />
                </div>

                {clearErr && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 font-semibold text-red-700">
                    {clearErr}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={() => setClearAllModalOpen(false)}
                    className="py-2.5 px-4 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={clearing || confirmKeyword.trim() !== "KOSONGKAN"}
                    onClick={handleExecuteClearAll}
                    className="py-2.5 px-4 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-red-500/20"
                  >
                    {clearing ? "Mengosongkan..." : "Ya, Kosongkan Siswa"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive Import Modal (File & Paste support) */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !importLoading && setImportModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 md:p-7 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-1 border-b border-slate-200">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  Import Data Siswa (Excel &amp; Dapodik)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Mendukung file .xlsx, .xls, .csv, atau tempel/copy-paste teks data langsung.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs: Upload File vs Paste Text */}
            <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
              <button
                type="button"
                onClick={() => setImportTab("file")}
                className={`flex-1 py-1.5 rounded-lg font-bold text-center transition ${
                  importTab === "file" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pilih File Excel / CSV
              </button>
              <button
                type="button"
                onClick={() => setImportTab("paste")}
                className={`flex-1 py-1.5 rounded-lg font-bold text-center transition ${
                  importTab === "paste" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tempel / Paste Teks dari Excel
              </button>
            </div>

            {importTab === "file" ? (
              <div className="space-y-3">
                <label className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer bg-slate-50 hover:bg-blue-50/40 transition">
                  <Upload className="w-8 h-8 text-blue-600" />
                  <span className="font-bold text-slate-800 text-center">
                    Klik untuk memilih file Excel / Presensi
                  </span>
                  <span className="text-[11px] text-slate-500 text-center">
                    Format didukung: <strong>.xlsx, .xls, .csv, .txt</strong>
                  </span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,.txt"
                    onChange={handleModalFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700">
                  Tempelkan / Paste teks data presensi Excel di sini:
                </label>
                <textarea
                  rows={6}
                  value={pastedText}
                  onChange={(e) => handlePasteChange(e.target.value)}
                  placeholder="Contoh:&#10;Nama Rombel: XI TKJ&#10;1.0,0074890056 / 252610001,AHMAD FARISI,L&#10;2.0,0087645607 / 252610002,AHMAD FAUZAN ADZIM,L..."
                  className="w-full p-3 rounded-xl border border-slate-300 font-mono text-[11px] focus:border-blue-600 outline-none leading-relaxed"
                />
              </div>
            )}

            {importError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                {importError}
              </div>
            )}

            {/* Live Detection Summary Card */}
            {previewStudents.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-emerald-950">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-emerald-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                    Terdeteksi {previewStudents.length} Siswa Siap Diimpor!
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {previewClasses.length} Rombel Terdeteksi
                  </span>
                </div>

                {previewClasses.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {previewClasses.map((clsName) => (
                      <span key={clsName} className="px-2 py-0.5 rounded-md bg-white border border-emerald-300 text-[10px] font-bold text-emerald-800">
                        {clsName}
                      </span>
                    ))}
                  </div>
                )}

                <div className="max-h-28 overflow-y-auto divide-y divide-emerald-200/60 border border-emerald-200/80 rounded-xl bg-white/70 px-2.5 py-1 text-[11px]">
                  {previewStudents.slice(0, 6).map((st) => (
                    <div key={st.nisn} className="py-1 flex items-center justify-between text-slate-700">
                      <span className="font-bold">{st.full_name}</span>
                      <span className="font-mono text-slate-500">{st.nisn} ({st.gender})</span>
                    </div>
                  ))}
                  {previewStudents.length > 6 && (
                    <div className="py-1 text-center font-semibold text-emerald-700 text-[10px]">
                      + {previewStudents.length - 6} siswa lainnya...
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={importLoading}
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importLoading || previewStudents.length === 0}
                onClick={handleExecuteImport}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20"
              >
                {importLoading ? "Mengimpor..." : `Konfirmasi & Masukkan ${previewStudents.length} Siswa`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
