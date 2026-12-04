"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ClipboardPlus,
  MessageCircle,
  Pencil,
  Printer,
  Sparkles,
  Trash2,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { formatDateTimeID, getDisiplinStage } from "@/lib/disiplin";
import { getStudentPin } from "@/lib/seed-data";
import { compressImageFile } from "@/lib/image-compress";
import { Avatar } from "@/components/Avatar";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { DisiplinProgress } from "@/components/DisiplinProgress";
import { EvidenceModal } from "@/components/EvidenceModal";
import { PrintSpModal } from "@/components/PrintSpModal";
import { RulesModal } from "@/components/RulesModal";
import { RejectRecordModal } from "@/components/RejectRecordModal";
import type { GradeLevel, PointRecord, StudentWithScore } from "@/types/database";

const ESCALATION_PRESETS = [
  { stage: 1, label: "Pembinaan & Konseling Wali Kelas (Tahap 1)" },
  { stage: 2, label: "Konseling Individu Guru BK (Tahap 2)" },
  { stage: 3, label: "Pemanggilan Orang Tua & SP 1 (Tahap 3)" },
  { stage: 4, label: "Pemanggilan Orang Tua & SP 2 Kepsek (Tahap 4)" },
  { stage: 5, label: "Konferensi Kasus / Rapat Dewan Guru (Tahap 5)" },
  { stage: 1, label: "Home Visit / Kunjungan Rumah Wali Kelas & BK" },
];

export default function StudentProfilePage() {
  const params = useParams();
  const router = useRouter();
  const nisn = String(params?.nisn || "");
  const {
    user,
    loading,
    classes,
    students,
    records,
    getPublicStudentByNisn,
    updateStudent,
    deleteStudent,
    updateStudentAvatar,
    voidPointRecord,
    warningLogs,
    logWarningIssued,
  } = useApp();

  const [fetchedStudent, setFetchedStudent] = useState<StudentWithScore | null>(null);
  const [fetchedTimeline, setFetchedTimeline] = useState<PointRecord[]>([]);
  const [fetching, setFetching] = useState(true);
  const [evidenceRec, setEvidenceRec] = useState<PointRecord | null>(null);
  const [spOpen, setSpOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Filter Buku Perkembangan 3 Tahun (Kelas X, XI, XII & Tipe Positif/Negatif)
  const [gradeFilter, setGradeFilter] = useState<"ALL" | GradeLevel>("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "redemption" | "violation">("ALL");

  // Modal Catat Konseling / Pemanggilan Ortu / Eskalasi (Wali Kelas & BK)
  const [counselModalOpen, setCounselModalOpen] = useState(false);
  const [counselPresetIdx, setCounselPresetIdx] = useState<number>(0);
  const [counselCustomTitle, setCounselCustomTitle] = useState("");
  const [counselNotes, setCounselNotes] = useState("");
  const [counselPlan, setCounselPlan] = useState("");
  const [counselParentAttended, setCounselParentAttended] = useState(false);
  const [counselSaving, setCounselSaving] = useState(false);

  // Edit Student Modal (Admin only)
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editNisn, setEditNisn] = useState("");
  const [editNis, setEditNis] = useState("");
  const [editClassId, setEditClassId] = useState("");
  const [editGender, setEditGender] = useState<"L" | "P">("L");
  const [editPhone, setEditPhone] = useState("");
  const [editPin, setEditPin] = useState("");
  const [editErr, setEditErr] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");
  const [voidingRec, setVoidingRec] = useState<PointRecord | null>(null);
  const [voidingBusy, setVoidingBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setFetching(true);
      const res = await getPublicStudentByNisn(nisn);
      if (!active) return;
      setFetchedStudent(res?.student || null);
      setFetchedTimeline(res?.records || []);
      setFetching(false);
    }
    if (!loading && nisn) load();
    return () => {
      active = false;
    };
  }, [nisn, loading, getPublicStudentByNisn, students, records]);

  const liveStudent = useMemo(
    () => students.find((s) => s.nisn === nisn) || fetchedStudent,
    [students, nisn, fetchedStudent]
  );

  const timeline = useMemo(() => {
    if (liveStudent && records.length > 0) {
      const localRecs = records
        .filter((r) => r.student_id === liveStudent.id && (user ? true : r.status === "approved"))
        .sort((a, b) => new Date(b.incident_at).getTime() - new Date(a.incident_at).getTime());
      if (localRecs.length > 0 || fetchedTimeline.length === 0) return localRecs;
    }
    return fetchedTimeline;
  }, [liveStudent, records, user, fetchedTimeline]);

  const student = liveStudent;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !student) return;
    setUploadingAvatar(true);
    setAvatarNotice("");
    try {
      const { blob, dataUrl } = await compressImageFile(file, 480, 0.78);
      const res = await updateStudentAvatar(student.id, blob, dataUrl);
      if (res.ok) {
        setFetchedStudent((prev) => (prev ? { ...prev, avatar_url: dataUrl } : prev));
        setAvatarNotice("Foto profil berhasil diperbarui.");
      } else {
        setAvatarNotice(res.error || "Gagal menyimpan foto.");
      }
    } catch (err) {
      setAvatarNotice(err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleResetAvatar = async () => {
    if (!student) return;
    setUploadingAvatar(true);
    const res = await updateStudentAvatar(student.id, null, null);
    if (res.ok) {
      setFetchedStudent((prev) => (prev ? { ...prev, avatar_url: null } : prev));
      setAvatarNotice("Foto dikembalikan ke placeholder.");
    }
    setUploadingAvatar(false);
  };

  const openEdit = () => {
    if (!student) return;
    setEditName(student.full_name);
    setEditNisn(student.nisn);
    setEditNis(student.nis || "");
    setEditClassId(student.class_id);
    setEditGender(student.gender);
    setEditPhone(student.parent_phone_wa || "");
    setEditPin(getStudentPin(student));
    setEditErr("");
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    const res = await updateStudent(student.id, {
      full_name: editName,
      nisn: editNisn,
      nis: editNis || null,
      class_id: editClassId,
      gender: editGender,
      parent_phone_wa: editPhone || null,
      parent_pin: editPin || null,
    });
    if (!res.ok) {
      setEditErr(res.error || "Gagal menyimpan.");
      return;
    }
    setEditOpen(false);
    if (editNisn.trim() !== student.nisn) {
      router.replace(`/siswa/${editNisn.trim()}`);
    }
  };

  const handleSaveCounseling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    setCounselSaving(true);
    const preset = ESCALATION_PRESETS[counselPresetIdx] || ESCALATION_PRESETS[0];
    const actionLabel = counselCustomTitle.trim() || preset.label;
    await logWarningIssued(
      student.id,
      preset.stage,
      actionLabel,
      student.current_score,
      counselNotes,
      {
        parentAttended: counselParentAttended,
        followUpPlan: counselPlan,
      }
    );
    setCounselSaving(false);
    setCounselModalOpen(false);
    setCounselCustomTitle("");
    setCounselNotes("");
    setCounselPlan("");
    setCounselParentAttended(false);
  };

  const shareParentAccessWa = () => {
    if (!student) return;
    const pin = getStudentPin(student);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const magicLink = `${origin}/ortu?nisn=${encodeURIComponent(student.nisn)}&pin=${encodeURIComponent(pin)}`;
    const text = `Assalamualaikum Bapak/Ibu Orang Tua/Wali dari *${student.full_name}* (Kelas ${student.class_name}).\n\nBerikut link resmi untuk memantau Poin Prestasi & Kedisiplinan putra/putri Bapak/Ibu di SMK Global Insan secara mudah (cukup 1x klik tanpa ketik password):\n👉 ${magicLink}\n\nData Manual:\n• NISN: *${student.nisn}*\n• PIN Khusus Ortu: *${pin}*`;
    const cleanPhone = (student.parent_phone_wa || "").replace(/\D/g, "").replace(/^0/, "62");
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleDeleteCurrentStudent = () => {
    setDeleteErr("");
    setDeleteOpen(true);
  };

  const confirmDeleteCurrentStudent = async () => {
    if (!student) return;
    setDeleting(true);
    setDeleteErr("");
    const res = await deleteStudent(student.id);
    setDeleting(false);
    if (!res.ok) {
      setDeleteErr(res.error || "Gagal menghapus siswa.");
      return;
    }
    setDeleteOpen(false);
    setEditOpen(false);
    router.replace("/siswa");
  };

  const handleVoid = (rec: PointRecord) => {
    setVoidingRec(rec);
  };

  const confirmVoid = async (reason: string) => {
    if (!voidingRec) return;
    setVoidingBusy(true);
    const res = await voidPointRecord(voidingRec.id, reason);
    setVoidingBusy(false);
    setVoidingRec(null);
    if (!res.ok) {
      alert(res.error || "Gagal membatalkan catatan poin.");
    }
  };

  if (loading || fetching) {
    return <div className="p-10 text-center text-sm text-slate-500">Memuat profil siswa...</div>;
  }

  if (!student) {
    return (
      <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
        <h1 className="text-base font-bold text-slate-900">Siswa Tidak Ditemukan</h1>
        <p className="text-xs text-slate-500">
          Data siswa dengan NISN <code className="font-mono">{nisn}</code> tidak tersedia.
        </p>
        <Link href="/" className="inline-block px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const stage = getDisiplinStage(student.current_score, student.has_instant_out);
  const isAdmin = user?.role === "admin";
  const isGuru = user?.role === "guru";
  const canEditPhoto = Boolean(isAdmin || isGuru);
  const approvedRecords = timeline.filter((r) => r.status === "approved");
  const studentWarnings = warningLogs
    .filter((w) => w.student_id === student.id)
    .sort((a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime());

  // Rekap 3 Tahun per Jenjang Kelas (Kelas X, XI, XII) untuk Pertimbangan Kebijakan Sekolah
  const gradeSummary = (["X", "XI", "XII"] as const).map((g) => {
    const recs = approvedRecords.filter((r) => (r.grade_level_snapshot || student.grade_level) === g);
    const pos = recs.filter((r) => r.record_type === "redemption").reduce((acc, r) => acc + r.points, 0);
    const neg = recs.filter((r) => r.record_type === "violation").reduce((acc, r) => acc + r.points, 0);
    return { grade: g, pos, neg, count: recs.length };
  });

  const filteredTimeline = timeline.filter((rec) => {
    const recGrade = rec.grade_level_snapshot || student.grade_level;
    if (gradeFilter !== "ALL" && recGrade !== gradeFilter) return false;
    if (typeFilter !== "ALL" && rec.record_type !== typeFilter) return false;
    return true;
  });

  const badgeClass =
    stage.tone === "danger"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : stage.tone === "warn"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : "bg-emerald-50 text-emerald-700 border-emerald-200";

  return (
    <div className="space-y-5">
      <Link
        href={user ? "/siswa" : "/"}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke {user ? "Daftar Siswa" : "Pencarian Siswa"}
      </Link>

      {/* ==================== PROFILE HEADER & SUM POSITIF / NEGATIF ==================== */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex flex-col items-center gap-1.5">
              <Avatar
                name={student.full_name}
                src={student.avatar_url}
                size="xl"
                editable={canEditPhoto}
                onEditClick={() => fileInputRef.current?.click()}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              {canEditPhoto && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    {uploadingAvatar ? "Mengunggah..." : student.avatar_url ? "Ganti Foto" : "Tambah Foto"}
                  </button>
                  {student.avatar_url && (
                    <button
                      type="button"
                      onClick={handleResetAvatar}
                      className="text-[11px] text-slate-400 hover:text-rose-600"
                      title="Kembalikan ke placeholder"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900">{student.full_name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeClass}`}>
                  {stage.fullLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                NISN: <span className="font-mono font-semibold text-slate-700">{student.nisn}</span>
                {student.nis ? ` • NIS: ${student.nis}` : ""} • Kelas:{" "}
                <strong className="text-slate-800">{student.class_name}</strong> • Wali Kelas:{" "}
                <strong className="text-slate-800">{student.wali_kelas_name}</strong>
              </p>
              {user && (
                <p className="text-[11px] text-emerald-800 font-semibold">
                  🔑 PIN Akun Orang Tua: <code className="font-mono font-extrabold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">{getStudentPin(student)}</code>
                  <span className="text-slate-400 font-normal ml-1.5">• Masa berlaku poin akumulatif 3–4 tahun (Kelas X–XII)</span>
                </p>
              )}
              <p className="text-xs text-slate-600">{stage.description}</p>
              {avatarNotice && <p className="text-xs font-semibold text-emerald-700">{avatarNotice}</p>}
            </div>
          </div>

          {/* 3 Kotak Jelas: Sum Positif (+), Sum Pelanggaran (-), & Skor Akhir */}
          <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-center">
              <div className="text-[10px] text-emerald-800 font-bold flex items-center justify-center gap-1">
                <Award className="w-3 h-3 text-emerald-600" /> Poin Positif
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono text-emerald-700">
                +{student.total_positive_points}
              </div>
              <div className="text-[10px] text-emerald-700">Apresiasi/Prestasi</div>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 text-center">
              <div className="text-[10px] text-rose-800 font-bold flex items-center justify-center gap-1">
                <TriangleAlert className="w-3 h-3 text-rose-600" /> Pelanggaran
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono text-rose-700">
                -{student.total_violation_points}
              </div>
              <div className="text-[10px] text-rose-700">Total Negatif</div>
            </div>

            <div className="bg-slate-900 text-white rounded-xl px-3.5 py-2.5 text-center">
              <div className="text-[10px] text-slate-300 font-bold">Skor Bersih</div>
              <div className="text-lg sm:text-xl font-extrabold font-mono">
                {student.current_score}
                <span className="text-[10px] font-normal text-slate-400">/450</span>
              </div>
              <div className="text-[10px] text-slate-300">Akumulasi 3 Thn</div>
            </div>
          </div>
        </div>

        <DisiplinProgress
          score={student.current_score}
          hasInstantOut={student.has_instant_out}
          warnings={studentWarnings}
        />

        {/* Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200">
          {isAdmin || isGuru ? (
            <>
              <Link
                href={`/catat?mode=violation&nisn=${student.nisn}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
              >
                <ClipboardPlus className="w-3.5 h-3.5" /> + Catat Pelanggaran
              </Link>
              <Link
                href={`/catat?mode=redemption&nisn=${student.nisn}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                <Sparkles className="w-3.5 h-3.5" /> 🌟 + Apresiasi / Tebus
              </Link>
              <button
                type="button"
                onClick={() => setCounselModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
              >
                <ClipboardCheck className="w-3.5 h-3.5" /> + Catat Konseling / Panggilan Ortu
              </button>
              <button
                type="button"
                onClick={shareParentAccessWa}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-bold hover:bg-emerald-100"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" /> Kirim Link Pantau WA Ortu
              </button>
              {isAdmin && (
                <>
                  <button
                    onClick={() => setSpOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5" /> Cetak Surat / SP
                  </button>
                  <button
                    onClick={openEdit}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit Siswa &amp; PIN
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <button
                onClick={() => setRulesOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
              >
                <BookOpen className="w-3.5 h-3.5" /> Lihat Tata Tertib &amp; Poin Apresiasi
              </button>
              <span className="text-xs text-slate-500">
                Hanya menampilkan catatan yang sudah diverifikasi oleh Guru BK.
              </span>
            </>
          )}
        </div>
      </section>

      {/* ==================== HISTORI AKSI KONSELING, PEMANGGILAN ORTU & ESKALASI ==================== */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-blue-50/60 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-blue-700" />
              Histori Tindak Lanjut Konseling, Pemanggilan Ortu &amp; Eskalasi (Wali Kelas &amp; BK)
            </h2>
            <p className="text-[11px] text-slate-600">
              Rekam jejak eskalasi pembinaan berjenjang dari P1 (Wali Kelas) hingga P5 (Dewan Guru).
            </p>
          </div>
          {(isAdmin || isGuru) && (
            <button
              type="button"
              onClick={() => setCounselModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> + Catat Aksi Pembinaan
            </button>
          )}
        </div>

        {studentWarnings.length === 0 ? (
          <div className="p-6 text-center space-y-1.5">
            <div className="text-xs font-bold text-slate-700">
              Belum Ada Riwayat Pemanggilan Orang Tua / Konseling Khusus
            </div>
            <p className="text-xs text-slate-500">
              {user
                ? 'Klik tombol "+ Catat Aksi Pembinaan" di kanan atas untuk mendokumentasikan konseling Wali Kelas, Guru BK, atau kunjungan rumah.'
                : "Siswa belum memiliki catatan eskalasi surat peringatan."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {studentWarnings.map((w) => (
              <div key={w.id} className="p-4 md:p-5 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1 min-w-[240px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold border ${
                        w.stage >= 3
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-blue-50 text-blue-800 border-blue-200"
                      }`}
                    >
                      Tahap P{w.stage}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900">{w.action_type}</span>
                    {w.parent_attended && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                        👨‍👩‍👦 Orang Tua Hadir / Terkonfirmasi
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-500">
                      (Skor saat tindakan: {w.score_snapshot} pt)
                    </span>
                  </div>
                  {w.notes && <p className="text-xs text-slate-700 leading-relaxed">{w.notes}</p>}
                  {w.follow_up_plan && (
                    <div className="text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-100 px-3 py-1.5 rounded-lg inline-block">
                      📌 Tindak Lanjut / Komitmen: {w.follow_up_plan}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">
                    Waktu: {formatDateTimeID(w.issued_at)} • Pembina / Pelaksana:{" "}
                    <strong className="text-slate-700">{w.issued_by_name}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================== REKAP PERTIMBANGAN KEBIJAKAN 3 TAHUN & BUKU PERKEMBANGAN ==================== */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 md:p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Buku Perkembangan Digital &amp; Rekam Jejak 3 Tahun (Kelas X – XI – XII)
              </h2>
              <p className="text-xs text-slate-500">
                Seluruh prestasi &amp; pelanggaran selama 3–4 tahun terlacak per jenjang kelas sebagai bahan pertimbangan kebijakan sekolah.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{filteredTimeline.length} catatan ditampilkan</span>
          </div>

          {/* Ringkasan Lintas Jenjang Kelas 1 - 2 - 3 (X, XI, XII) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {gradeSummary.map((gs) => {
              const isCurrent = student.grade_level === gs.grade;
              return (
                <button
                  key={gs.grade}
                  type="button"
                  onClick={() => setGradeFilter(gradeFilter === gs.grade ? "ALL" : gs.grade)}
                  className={`p-3 rounded-xl border text-left transition ${
                    gradeFilter === gs.grade
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600"
                      : "border-slate-200 bg-slate-50/70 hover:bg-slate-100/70"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                    <span>
                      Jenjang Kelas {gs.grade}{" "}
                      {isCurrent && (
                        <span className="ml-1 px-1.5 py-0.2 rounded bg-blue-700 text-white text-[10px]">Aktif</span>
                      )}
                    </span>
                    <span className="text-[11px] font-normal text-slate-500">{gs.count} catatan</span>
                  </div>
                  <div className="flex items-center gap-3 mt-1.5 text-xs font-mono font-bold">
                    <span className="text-emerald-700">🌟 Positif: +{gs.pos}</span>
                    <span className="text-rose-700">⚠️ Negatif: -{gs.neg}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Filter Jenjang & Tipe Catatan */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs font-bold gap-1">
              {(["ALL", "X", "XI", "XII"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`px-3 py-1 rounded-lg transition ${
                    gradeFilter === g ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {g === "ALL" ? "Semua Kelas (3 Thn)" : `Kelas ${g}`}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 text-xs font-bold gap-1">
              <button
                type="button"
                onClick={() => setTypeFilter("ALL")}
                className={`px-2.5 py-1 rounded-lg transition ${
                  typeFilter === "ALL" ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-white"
                }`}
              >
                Semua ({timeline.length})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("redemption")}
                className={`px-2.5 py-1 rounded-lg transition ${
                  typeFilter === "redemption" ? "bg-emerald-600 text-white" : "text-emerald-700 hover:bg-white"
                }`}
              >
                🌟 Prestasi / Positif
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("violation")}
                className={`px-2.5 py-1 rounded-lg transition ${
                  typeFilter === "violation" ? "bg-rose-600 text-white" : "text-rose-700 hover:bg-white"
                }`}
              >
                ⚠️ Pelanggaran
              </button>
            </div>
          </div>
        </div>

        {filteredTimeline.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold text-emerald-700">Tidak Ada Catatan pada Filter Ini</div>
            <p className="text-xs text-slate-500">Pilih tab &ldquo;Semua Kelas (3 Thn)&rdquo; untuk melihat seluruh jejak siswa.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredTimeline.map((rec) => {
              const isVoid = rec.status === "voided" || rec.status === "rejected";
              const isPending = rec.status === "pending";
              const recGrade = rec.grade_level_snapshot || student.grade_level;
              return (
                <div
                  key={rec.id}
                  className={`p-4 md:p-5 flex flex-wrap items-start justify-between gap-3 ${
                    isVoid ? "opacity-55 bg-slate-50" : ""
                  }`}
                >
                  <div className="space-y-1 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono font-bold text-xs border ${
                          rec.record_type === "violation"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        } ${isVoid ? "line-through" : ""}`}
                      >
                        {rec.is_instant_out
                          ? "INSTANT OUT"
                          : rec.record_type === "violation"
                          ? `-${rec.points} pt (Pelanggaran)`
                          : `🌟 +${rec.points} pt (Positif)`}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">
                        Kelas {recGrade}
                        {rec.academic_year_snapshot ? ` • ${rec.academic_year_snapshot}` : ""}
                      </span>
                      <span className={`text-sm font-bold text-slate-900 ${isVoid ? "line-through" : ""}`}>
                        {rec.title_snapshot}
                      </span>
                      {isPending && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                          Menunggu Verifikasi BK
                        </span>
                      )}
                      {rec.status === "voided" && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold">
                          Dibatalkan (Void)
                        </span>
                      )}
                      {rec.status === "rejected" && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-semibold">
                          Ditolak BK
                        </span>
                      )}
                    </div>

                    {rec.notes && <p className="text-xs text-slate-600">{rec.notes}</p>}
                    {rec.status_reason && (
                      <p className="text-xs text-rose-700 font-medium">Alasan: {rec.status_reason}</p>
                    )}

                    <div className="text-[11px] text-slate-500">
                      {formatDateTimeID(rec.incident_at)} • Kategori: {rec.category_snapshot} • Pencatat:{" "}
                      <strong>{rec.reported_by_name}</strong>
                      {rec.verified_by_name ? ` • Verifikasi: ${rec.verified_by_name}` : ""}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {rec.evidence_url ? (
                      <button
                        onClick={() => setEvidenceRec(rec)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Camera className="w-3.5 h-3.5" /> Bukti Foto
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Tanpa foto</span>
                    )}

                    {isAdmin && rec.status === "approved" && (
                      <button
                        onClick={() => handleVoid(rec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-500 hover:text-rose-700 hover:border-rose-200"
                        title="Hapus / batalkan catatan poin ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== MODAL CATAT KONSELING / PEMANGGILAN ORTU (WALI KELAS & BK) ==================== */}
      {counselModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => !counselSaving && setCounselModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCounseling}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full p-5 md:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Catat Aksi Konseling / Pemanggilan Ortu / Eskalasi
                </h2>
                <p className="text-[11px] text-slate-500">
                  Siswa: <strong>{student.full_name}</strong> ({student.class_name}) • Skor saat ini: {student.current_score} pt
                </p>
              </div>
              <button type="button" onClick={() => setCounselModalOpen(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-800 mb-1.5">1. Pilih Tahapan / Jenis Tindakan *</label>
                <div className="grid grid-cols-1 gap-1.5">
                  {ESCALATION_PRESETS.map((p, idx) => (
                    <label
                      key={p.label}
                      onClick={() => setCounselPresetIdx(idx)}
                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                        counselPresetIdx === idx
                          ? "border-blue-600 bg-blue-50/70 font-bold text-blue-950"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        checked={counselPresetIdx === idx}
                        onChange={() => setCounselPresetIdx(idx)}
                      />
                      <span>{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Judul Spesifik <span className="font-normal text-slate-400">(Opsional, kosongkan untuk pakai pilihan di atas)</span>
                </label>
                <input
                  value={counselCustomTitle}
                  onChange={(e) => setCounselCustomTitle(e.target.value)}
                  placeholder="Contoh: Konseling motivasi belajar bersama Wali Kelas..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">2. Hasil Konseling / Pertemuan *</label>
                <textarea
                  required
                  rows={3}
                  value={counselNotes}
                  onChange={(e) => setCounselNotes(e.target.value)}
                  placeholder="Tuliskan hasil pembinaan, respons siswa, atau hasil pembicaraan dengan orang tua..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">3. Komitmen Siswa / Rencana Tindak Lanjut</label>
                <input
                  value={counselPlan}
                  onChange={(e) => setCounselPlan(e.target.value)}
                  placeholder="Contoh: Pemantauan kehadiran 2 minggu & wajib penebusan poin ibadah..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 font-bold text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={counselParentAttended}
                  onChange={(e) => setCounselParentAttended(e.target.checked)}
                />
                👨‍👩‍👦 Orang Tua / Wali Murid hadir atau sudah dihubungi secara resmi
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setCounselModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={counselSaving}
                className="px-5 py-2 rounded-xl bg-blue-700 text-white font-bold hover:bg-blue-800 disabled:opacity-50"
              >
                {counselSaving ? "Menyimpan..." : "Simpan Riwayat Pembinaan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== EDIT STUDENT MODAL (ADMIN) ==================== */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setEditOpen(false)}>
          <form onSubmit={handleSaveEdit} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Edit Data Siswa &amp; PIN Orang Tua</h2>
              <button type="button" onClick={() => setEditOpen(false)}><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Nama Lengkap *</label>
                <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">NISN *</label>
                  <input required value={editNisn} onChange={(e) => setEditNisn(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">NIS</label>
                  <input value={editNis} onChange={(e) => setEditNis(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kelas</label>
                  <select value={editClassId} onChange={(e) => setEditClassId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jenis Kelamin</label>
                  <select value={editGender} onChange={(e) => setEditGender(e.target.value as "L" | "P")} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">No. WA Orang Tua</label>
                  <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="08..." className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">PIN Ortu (4 Digit)</label>
                  <input value={editPin} onChange={(e) => setEditPin(e.target.value.replace(/\D/g, "").slice(0, 6))} className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold" />
                </div>
              </div>
              {editErr && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 font-semibold">{editErr}</div>}
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDeleteCurrentStudent}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hapus Siswa
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-300 font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-700 text-white font-bold">Simpan Perubahan</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {evidenceRec && <EvidenceModal record={evidenceRec} onClose={() => setEvidenceRec(null)} />}
      {spOpen && <PrintSpModal student={student} approvedRecords={approvedRecords} onClose={() => setSpOpen(false)} />}
      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
      {deleteOpen && (
        <ConfirmDeleteModal
          title="HAPUS SISWA?"
          targetName={student.full_name}
          targetSub={`NISN: ${student.nisn} • ${student.class_name}`}
          targetAvatar={student.avatar_url}
          variant="student"
          description="Data siswa beserta seluruh riwayat poin dan surat peringatannya akan dihapus permanen dan tidak bisa dikembalikan."
          tip='Jika siswa sudah lulus atau pindah dan ingin riwayat tetap tersimpan, cukup nonaktifkan status "Siswa Aktif" dari halaman Daftar Siswa.'
          loading={deleting}
          error={deleteErr}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={confirmDeleteCurrentStudent}
        />
      )}
      {voidingRec && (
        <RejectRecordModal
          open={!!voidingRec}
          mode="void"
          studentName={student.full_name}
          studentClass={student.class_name}
          recordTitle={voidingRec.title_snapshot}
          points={voidingRec.points}
          recordType={voidingRec.record_type}
          reportedBy={voidingRec.reported_by_name}
          loading={voidingBusy}
          onClose={() => setVoidingRec(null)}
          onConfirm={confirmVoid}
        />
      )}
    </div>
  );
}
