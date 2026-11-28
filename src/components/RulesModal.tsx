"use client";

import React, { useMemo, useState } from "react";
import { X, Search, Plus, Trash2, ShieldCheck } from "lucide-react";
import { useApp } from "@/lib/store";
import { DISIPLIN_STAGES } from "@/lib/disiplin";
import type { RuleType } from "@/types/database";

export function RulesModal({ onClose }: { onClose: () => void }) {
  const { user, rules, addRule, deleteRule } = useApp();
  const [tab, setTab] = useState<"violation" | "redemption" | "stages">("redemption");
  const [search, setSearch] = useState("");

  // Admin Quick Add Rule State
  const [showAddForm, setShowAddForm] = useState(false);
  const [rTitle, setRTitle] = useState("");
  const [rCat, setRCat] = useState("Lain-Lain");
  const [rPoints, setRPoints] = useState(15);
  const [rInstantOut, setRInstantOut] = useState(false);
  const [addMsg, setAddMsg] = useState("");

  const activeRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter(
      (r) =>
        r.is_active &&
        r.type === tab &&
        (!q || r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
    );
  }, [rules, tab, search]);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rTitle.trim()) return;
    setAddMsg("");
    const res = await addRule({
      type: tab as RuleType,
      category: rCat.trim() || "Umum",
      title: rTitle.trim(),
      points: rInstantOut ? 450 : Number(rPoints) || 10,
      is_instant_out: rInstantOut,
    });
    if (res.ok) {
      setRTitle("");
      setShowAddForm(false);
      setAddMsg("Aturan berhasil ditambahkan!");
      setTimeout(() => setAddMsg(""), 3000);
    } else {
      setAddMsg(res.error || "Gagal menambah aturan.");
    }
  };

  const handleDelete = async (id: string, title: string) => {
    const ok = window.confirm(`Apakah Anda yakin ingin menghapus aturan tata tertib:\n"${title}"?\n\nAturan yang dihapus tidak dapat dikembalikan.`);
    if (!ok) return;
    await deleteRule(id);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              Tata Tertib Murid &amp; Cara Penebusan Poin
              {user?.role === "admin" && (
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-extrabold text-[10px]">
                  Mode Admin Aktif
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500">SMK Global Insan Tangerang — Referensi Resmi Sekolah</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50">
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-white">
            <button onClick={() => { setTab("redemption"); setShowAddForm(false); }} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === "redemption" ? "bg-emerald-600 text-white" : "text-slate-600"}`}>
              Penebusan &amp; Prestasi (-)
            </button>
            <button onClick={() => { setTab("violation"); setShowAddForm(false); }} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === "violation" ? "bg-rose-600 text-white" : "text-slate-600"}`}>
              Pelanggaran (+)
            </button>
            <button onClick={() => { setTab("stages"); setShowAddForm(false); }} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === "stages" ? "bg-blue-700 text-white" : "text-slate-600"}`}>
              5 Tahap Disiplin
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 justify-end min-w-[200px]">
            {tab !== "stages" && (
              <div className="relative flex-1 max-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari aturan..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            )}

            {user?.role === "admin" && tab !== "stages" && (
              <button
                type="button"
                onClick={() => setShowAddForm(!showAddForm)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddForm ? "Tutup Form" : "Tambah Aturan"}
              </button>
            )}
          </div>
        </div>

        {addMsg && (
          <div className="px-5 py-2 bg-emerald-50 border-b border-emerald-200 text-xs font-bold text-emerald-800">
            {addMsg}
          </div>
        )}

        {/* Inline Add Rule Form for Admin */}
        {showAddForm && user?.role === "admin" && (
          <form onSubmit={handleCreateRule} className="p-4 bg-blue-50/60 border-b border-blue-200 space-y-2 text-xs">
            <div className="font-bold text-blue-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              Tambah Aturan {tab === "violation" ? "Pelanggaran (+)" : "Penebusan (-)"} Baru
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                value={rTitle}
                onChange={(e) => setRTitle(e.target.value)}
                placeholder="Nama aturan / kegiatan..."
                className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
              <input
                value={rCat}
                onChange={(e) => setRCat(e.target.value)}
                placeholder="Kategori (mis. Kedisiplinan / Ibadah)"
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                  Poin:
                  <input
                    type="number"
                    min={1}
                    max={450}
                    disabled={rInstantOut}
                    value={rPoints}
                    onChange={(e) => setRPoints(Number(e.target.value))}
                    className="w-16 px-2 py-1 rounded-md border border-slate-300 bg-white font-mono font-bold"
                  />
                </label>
                {tab === "violation" && (
                  <label className="inline-flex items-center gap-1 text-rose-700 font-semibold cursor-pointer">
                    <input type="checkbox" checked={rInstantOut} onChange={(e) => setRInstantOut(e.target.checked)} />
                    Instant OUT
                  </label>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1 rounded-lg bg-blue-700 text-white font-bold hover:bg-blue-800"
                >
                  Simpan Aturan
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="p-5 overflow-y-auto space-y-3 text-xs">
          {tab === "redemption" && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              <strong>Cara Menebus Poin Pelanggaran:</strong> Siswa dapat mengurangi akumulasi poin melalui <strong>Hafalan Al-Quran Juz 30</strong>, <strong>Kerja Bakti</strong>, <strong>Membantu Guru</strong>, keaktifan <strong>OSIS/Pengurus Kelas</strong>, atau meraih <strong>Prestasi Lomba</strong> (dicatat oleh Guru BK).
            </div>
          )}

          {tab === "stages" ? (
            <div className="space-y-2.5">
              {DISIPLIN_STAGES.map((st) => (
                <div key={st.stage} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Proses {st.stage} — Pembina: {st.pembina}</span>
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-white border border-slate-200">{st.range} poin</span>
                  </div>
                  <div className="text-slate-600">Ambang Panggilan: <span className="font-mono">{st.panggilan.join(" / ")}</span></div>
                  <p className="text-slate-700">{st.process}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {activeRules.length === 0 ? (
                <div className="p-6 text-center text-slate-500">Aturan tidak ditemukan.</div>
              ) : (
                activeRules.map((r) => (
                  <div key={r.id} className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-3 hover:bg-slate-50/70 transition">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900">{r.title}</div>
                      <div className="text-[11px] text-slate-500">{r.category}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-md font-mono font-bold ${
                          r.type === "violation"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {r.is_instant_out ? "INSTANT OUT" : r.type === "violation" ? `+${r.points}` : `-${r.points}`}
                      </span>

                      {user?.role === "admin" && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id, r.title)}
                          title={`Hapus aturan "${r.title}"`}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
