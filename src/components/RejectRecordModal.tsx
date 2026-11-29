"use client";

import React, { useState, useEffect } from "react";
import { AlertCircle, X, XCircle, Check, Sparkles } from "lucide-react";

interface RejectRecordModalProps {
  open: boolean;
  mode?: "reject" | "void" | "cancel";
  title?: string;
  subtitle?: string;
  recordTitle?: string;
  studentName?: string;
  studentClass?: string;
  points?: number;
  recordType?: "violation" | "redemption";
  reportedBy?: string;
  defaultReason?: string;
  presets?: string[];
  confirmLabel?: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

const DEFAULT_PRESETS_REJECT = [
  "Data / bukti kurang lengkap",
  "Bukan pelanggaran tata tertib",
  "Sudah diselesaikan secara kekeluargaan",
  "Salah pemilihan nama siswa / kelas",
  "Laporan ganda / duplikat",
];

const DEFAULT_PRESETS_VOID = [
  "Salah input data / koreksi BK",
  "Klarifikasi wali kelas / guru piket",
  "Siswa telah melakukan klarifikasi",
  "Kesalahan administratif sistem",
];

export function RejectRecordModal({
  open,
  mode = "reject",
  title,
  subtitle,
  recordTitle,
  studentName,
  studentClass,
  points,
  recordType = "violation",
  reportedBy,
  defaultReason = "",
  presets,
  confirmLabel,
  loading = false,
  onClose,
  onConfirm,
}: RejectRecordModalProps) {
  const [reason, setReason] = useState(defaultReason);

  // Sync defaultReason when modal opens
  useEffect(() => {
    if (open) {
      setReason(defaultReason || (mode === "reject" ? "Data / bukti kurang lengkap" : "Salah input data / koreksi BK"));
    }
  }, [open, defaultReason, mode]);

  if (!open) return null;

  const activePresets = presets || (mode === "void" ? DEFAULT_PRESETS_VOID : DEFAULT_PRESETS_REJECT);
  const modalTitle = title || (mode === "void" ? "Batalkan Catatan Poin" : "Tolak Laporan Kedisiplinan");
  const modalSubtitle =
    subtitle ||
    (mode === "void"
      ? "Catatan poin yang sudah disetujui akan dibatalkan dan skor siswa akan dikembalikan ke kondisi sebelumnya."
      : "Laporan yang ditolak tidak akan dimasukkan ke rekap poin siswa. Berikan alasan penolakan untuk catatan BK dan pelapor.");
  const actionButtonText = confirmLabel || (mode === "void" ? "Batalkan Catatan" : "Tolak Laporan Ini");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    onConfirm(reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={() => !loading && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 md:p-7 space-y-5 text-left animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
              <XCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">{modalTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{modalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Record Summary Card */}
        {(studentName || recordTitle) && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-slate-900 truncate">{studentName}</span>
                {studentClass && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-bold">
                    {studentClass}
                  </span>
                )}
              </div>
              {typeof points === "number" && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    recordType === "violation"
                      ? "bg-rose-100 text-rose-700 border border-rose-200"
                      : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  {recordType === "violation" ? `+${points} pt` : `-${points} pt`}
                </span>
              )}
            </div>

            {recordTitle && (
              <p className="text-xs text-slate-600 font-medium line-clamp-2 leading-relaxed">
                {recordTitle}
              </p>
            )}

            {reportedBy && (
              <p className="text-[11px] text-slate-400 pt-0.5">
                Pelapor: <span className="text-slate-600 font-medium">{reportedBy}</span>
              </p>
            )}
          </div>
        )}

        {/* Reason Presets Chips */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Pilih Alasan Cepat:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activePresets.map((preset) => {
              const isSelected = reason === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={loading}
                  onClick={() => setReason(preset)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition border ${
                    isSelected
                      ? "bg-rose-50 border-rose-300 text-rose-700 ring-1 ring-rose-300"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reason Textarea */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Alasan Penolakan / Catatan Khusus: <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              disabled={loading}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Tuliskan keterangan detail alasan penolakan..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition resize-none"
            />
            <p className="text-[11px] text-slate-400">
              Keterangan ini akan tersimpan pada riwayat status laporan untuk transparansi.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || !reason.trim()}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              <span>{loading ? "Memproses..." : actionButtonText}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
