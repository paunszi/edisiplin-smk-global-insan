"use client";

import React, { useEffect } from "react";
import { CheckCircle2, UserCheck, X } from "lucide-react";
import { useApp } from "@/lib/store";

export function NotificationToast() {
  const { recentNotification, clearNotification } = useApp();

  useEffect(() => {
    if (!recentNotification) return;
    const timer = setTimeout(() => {
      clearNotification();
    }, 6000);
    return () => clearTimeout(timer);
  }, [recentNotification, clearNotification]);

  if (!recentNotification) return null;

  return (
    <aside
      aria-label="Notifikasi sistem"
      className="fixed left-5 bottom-6 z-[70] max-w-sm w-full bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-slate-700/60 flex items-start gap-3 animate-in slide-in-from-left duration-300"
    >
      <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
        {recentNotification.type === "staff" ? (
          <UserCheck className="w-5 h-5" />
        ) : (
          <CheckCircle2 className="w-5 h-5" />
        )}
      </div>

      <div className="flex-1 min-w-0 pr-1">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="px-1.5 py-0.2 rounded-md text-[10px] font-black bg-emerald-500 text-white tracking-wider">
            NEW
          </span>
          <span className="text-xs font-bold text-slate-100 truncate">
            {recentNotification.title}
          </span>
        </div>
        <p className="text-[11px] text-slate-300 leading-snug break-words">
          {recentNotification.message}
        </p>
      </div>

      <button
        onClick={clearNotification}
        className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 shrink-0"
        title="Tutup notifikasi"
      >
        <X className="w-4 h-4" />
      </button>
    </aside>
  );
}
