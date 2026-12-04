"use client";

import React from "react";
import { CheckCircle2, Clock } from "lucide-react";
import { DISIPLIN_STAGES, getDisiplinStage } from "@/lib/disiplin";
import type { WarningLog } from "@/types/database";

interface Props {
  score: number;
  hasInstantOut?: boolean;
  warnings?: WarningLog[];
}

export function DisiplinProgress({ score, hasInstantOut = false, warnings = [] }: Props) {
  const effectiveScore = hasInstantOut ? 450 : score;
  const pct = Math.min(100, Math.round((effectiveScore / 450) * 100));
  const stage = getDisiplinStage(score, hasInstantOut);

  const barColor =
    stage.tone === "danger"
      ? "bg-rose-600"
      : stage.tone === "warn"
      ? "bg-amber-500"
      : "bg-emerald-500";

  return (
    <div className="space-y-3">
      <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {DISIPLIN_STAGES.map((item) => {
          const reached = effectiveScore >= item.min;
          const actionsCount = warnings.filter((w) => w.stage === item.stage).length;
          return (
            <div
              key={item.stage}
              className={`p-2.5 rounded-xl border text-center transition space-y-1 ${
                reached
                  ? item.stage >= 3
                    ? "bg-rose-50 border-rose-300 text-rose-900"
                    : "bg-amber-50 border-amber-300 text-amber-900"
                  : actionsCount > 0
                  ? "bg-blue-50/70 border-blue-200 text-blue-900"
                  : "bg-slate-50 border-slate-200 text-slate-500"
              }`}
            >
              <div className="text-[11px] font-extrabold">P{item.stage}: {item.shortLabel}</div>
              <div className="text-[10px] font-mono opacity-80">{item.range} pt</div>
              {actionsCount > 0 ? (
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  <CheckCircle2 className="w-2.5 h-2.5" /> {actionsCount} Aksi
                </div>
              ) : reached ? (
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-bold">
                  <Clock className="w-2.5 h-2.5" /> Perlu Aksi
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
