import React, { useRef, useState } from 'react';
import {
  Activity,
  Download,
  MessageCircle,
  Pill,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
} from 'lucide-react';
import type { GoatProfile, VetMemoryRule } from '../types';
import {
  computeGoatHealthScore,
  formatShortMonthDay,
  getHealthStatusMeta,
} from '../utils/noteParser';
import {
  getPregnancyTrackerStatus,
  getWeightGrowthSummary,
} from '../utils/unifiedIntelligence';
import {
  buildVetWhatsAppSummary,
  buildWhatsAppShareUrl,
} from '../utils/whatsappShare';
import { GoatHealthChart, GoatWeightChart } from './Charts';

interface AllGoatsChartViewProps {
  goats: GoatProfile[];
  vetRules: VetMemoryRule[];
  isExportingPdf: boolean;
  isLightTheme?: boolean;
  onOpenAddGoat: () => void;
  onOpenLogWeight: (goat: GoatProfile) => void;
  onDeleteWeightLog: (goatId: string, weightLogId: string) => void;
  onDownloadChartPdf: (
    chartCanvases: Record<string, HTMLCanvasElement | null>
  ) => void;
  onDownloadGoatPdf: (
    goat: GoatProfile,
    chartCanvas: HTMLCanvasElement | null
  ) => void;
}

export const AllGoatsChartView: React.FC<AllGoatsChartViewProps> = ({
  goats,
  vetRules,
  isExportingPdf,
  isLightTheme = false,
  onOpenAddGoat,
  onOpenLogWeight,
  onDeleteWeightLog,
  onDownloadChartPdf,
  onDownloadGoatPdf,
}) => {
  const chartCanvasesRef = useRef<Record<string, HTMLCanvasElement | null>>({});
  const [chartModes, setChartModes] = useState<Record<string, 'health' | 'weight'>>(
    {}
  );

  const getMode = (goatId: string): 'health' | 'weight' =>
    chartModes[goatId] ?? 'health';

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="ios-title text-[21px] sm:text-2xl font-semibold text-white">
            All Goats Health Chart
          </h1>
          <p className="text-xs sm:text-[13px] font-normal text-[#8E8E93]">
            Unified health, weight growth &amp; vet sharing
          </p>
        </div>

        {goats.length > 0 && (
          <button
            type="button"
            onClick={() => onDownloadChartPdf(chartCanvasesRef.current)}
            disabled={isExportingPdf}
            className="ios-pill flex items-center gap-2 rounded-full px-4 py-2.5 text-xs sm:text-sm font-medium text-white min-h-[44px] disabled:opacity-60 shrink-0 whitespace-nowrap"
          >
            <Download className="h-4 w-4 stroke-[2] text-[#0A84FF]" />
            <span>{isExportingPdf ? 'Generating PDF…' : 'Download Chart PDF'}</span>
          </button>
        )}
      </header>

      {goats.length === 0 ? (
        <section className="ios-glass rounded-[28px] p-8 text-center space-y-3.5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 text-[#0A84FF]">
            <Activity className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="ios-title text-base font-semibold text-white">
              No Health Charts Yet
            </h2>
            <p className="text-xs sm:text-sm font-normal text-[#8E8E93]">
              Register a goat first to view unified health &amp; weight charts and download PDF reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddGoat}
            className="ios-blue-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Goat</span>
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {goats.map((goat) => {
            const score = computeGoatHealthScore(goat);
            const statusMeta = getHealthStatusMeta(score);
            const sortedMeds = [...goat.medicineLogs].sort(
              (a, b) =>
                new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
            );
            const activeMode = getMode(goat.id);
            const weightSummary = getWeightGrowthSummary(goat);
            const pregStatus = getPregnancyTrackerStatus(goat);
            const mother = goat.motherGoatId
              ? goats.find((g) => g.id === goat.motherGoatId)
              : undefined;
            const whatsAppUrl = buildWhatsAppShareUrl(
              buildVetWhatsAppSummary(goat, goats, vetRules)
            );

            return (
              <article
                key={goat.id}
                className="ios-glass rounded-[28px] p-4 sm:p-5 space-y-4"
              >
                {/* 1 & 2. Goat Profile + Current Health Score */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {goat.avatarUrl ? (
                      <img
                        src={goat.avatarUrl}
                        alt={goat.name}
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 shrink-0 rounded-full object-cover border border-white/30"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/[0.08] text-sm font-light text-white tabular-nums">
                        {goat.rollNo}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-full bg-white/[0.12] border border-white/25 px-2.5 py-0.5 text-[11px] font-medium text-white tabular-nums">
                          {goat.rollNo}
                        </span>
                        {mother && (
                          <span className="text-[11px] font-normal text-[#8E8E93]">
                            Kid of {mother.rollNo}
                          </span>
                        )}
                        {pregStatus.isPregnant && pregStatus.badgeLabel && (
                          <span className="text-[11px] font-medium text-[#30D158] tabular-nums">
                            · {pregStatus.badgeLabel}
                          </span>
                        )}
                      </div>
                      <h2 className="ios-title mt-1 truncate text-base sm:text-lg font-semibold text-white">
                        {goat.name}
                      </h2>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-2xl sm:text-[28px] font-light tracking-[-0.02em] text-white tabular-nums leading-none">
                      {score}%
                    </div>
                    <div className="mt-1 flex items-center justify-end gap-1.5 text-xs">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: statusMeta.dotColor }}
                      />
                      <span className={`font-medium ${statusMeta.textColor}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Medicines Administered (Names & Dates Only — No Photos) */}
                <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D1D1D6]">
                    <Pill className="h-3.5 w-3.5 text-[#0A84FF]" />
                    <span>Medicines Administered ({sortedMeds.length})</span>
                  </div>

                  {sortedMeds.length === 0 ? (
                    <p className="text-xs text-[#8E8E93]">
                      No medicines logged yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {sortedMeds.map((med) => {
                        const d = new Date(med.timestampISO);
                        const dateLabel = `${formatShortMonthDay(med.timestampISO)} ${d.getFullYear()}`;
                        return (
                          <span
                            key={med.id}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-2.5 py-1 text-xs text-white"
                          >
                            <span className="font-medium">{med.medicineName}</span>
                            <span className="text-[#8E8E93] tabular-nums">
                              · {dateLabel}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 4. Health Chart & Weight Growth Tracker Container */}
                <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Segmented Pill Toggle: Health | Weight (kg) */}
                      <div className="ios-dock-capsule inline-flex items-center rounded-full p-1">
                        <button
                          type="button"
                          onClick={() =>
                            setChartModes((prev) => ({ ...prev, [goat.id]: 'health' }))
                          }
                          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                            activeMode === 'health'
                              ? 'ios-dock-active text-white'
                              : 'text-[#8E8E93] hover:text-white'
                          }`}
                        >
                          Health
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setChartModes((prev) => ({ ...prev, [goat.id]: 'weight' }))
                          }
                          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                            activeMode === 'weight'
                              ? 'ios-dock-active text-[#30D158]'
                              : 'text-[#8E8E93] hover:text-white'
                          }`}
                        >
                          Weight (kg)
                        </button>
                      </div>

                      <span className="inline-flex items-center gap-1 text-[11px] font-normal text-[#8E8E93]">
                        <RefreshCw className="h-2.5 w-2.5 stroke-[2] text-[#30D158]" />
                        <span>Notes ({goat.notes.length})</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenLogWeight(goat)}
                      className="ios-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-white min-h-[38px] whitespace-nowrap"
                    >
                      <Scale className="h-3.5 w-3.5 stroke-[2] text-[#30D158]" />
                      <span>+ Log Weight</span>
                    </button>
                  </div>

                  {/* Keep Health Chart rendered (visually hidden when Weight tab active so PDF canvas export still captures it) */}
                  <div className={activeMode === 'health' ? 'block' : 'hidden'}>
                    <GoatHealthChart
                      goat={goat}
                      isLightTheme={isLightTheme}
                      onCanvasReady={(canvas) => {
                        chartCanvasesRef.current[goat.id] = canvas;
                      }}
                    />
                  </div>

                  {activeMode === 'weight' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 tabular-nums">
                          <span className="text-[#8E8E93]">Latest Weight:</span>
                          <span className="text-base font-light text-white">
                            {weightSummary.latestKg !== null
                              ? `${weightSummary.latestKg.toFixed(1)} kg`
                              : '—'}
                          </span>
                          {weightSummary.deltaKg !== null && (
                            <span
                              className={`font-semibold ${
                                weightSummary.deltaKg >= 0
                                  ? 'text-[#30D158]'
                                  : 'text-[#FF453A]'
                              }`}
                            >
                              ({weightSummary.deltaKg >= 0 ? '+' : ''}
                              {weightSummary.deltaKg.toFixed(1)} kg)
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#8E8E93] tabular-nums">
                          {weightSummary.sortedLogs.length}{' '}
                          {weightSummary.sortedLogs.length === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>

                      <GoatWeightChart goat={goat} isLightTheme={isLightTheme} />

                      {weightSummary.sortedLogs.length > 0 && (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                          {[...weightSummary.sortedLogs].reverse().map((wLog) => (
                            <div
                              key={wLog.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-semibold text-white tabular-nums">
                                  {wLog.weightKg.toFixed(1)} kg
                                </span>
                                <span className="mx-1.5 text-[#8E8E93]">·</span>
                                <span className="text-[#8E8E93] tabular-nums">
                                  {formatShortMonthDay(wLog.timestampISO)}
                                </span>
                                {wLog.notes && (
                                  <span className="ml-1.5 text-[#D1D1D6] truncate">
                                    — {wLog.notes}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => onDeleteWeightLog(goat.id, wLog.id)}
                                aria-label={`Delete weight record ${wLog.weightKg} kg`}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] hover:bg-red-500/15 hover:text-[#FF453A]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Card Actions: Download PDF & One-Tap Share to Vet (WhatsApp) */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onDownloadGoatPdf(
                          goat,
                          chartCanvasesRef.current[goat.id] ?? null
                        )
                      }
                      disabled={isExportingPdf}
                      className="ios-pill flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white disabled:opacity-50 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 stroke-[2] text-[#0A84FF]" />
                      <span>Download PDF</span>
                    </button>

                    <a
                      href={whatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ios-emerald-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5 stroke-[2] text-[#30D158]" />
                      <span>Share to Vet</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Bottom Prominent Download Chart PDF Glass Button */}
          <button
            type="button"
            onClick={() => onDownloadChartPdf(chartCanvasesRef.current)}
            disabled={isExportingPdf}
            className="ios-blue-btn flex w-full min-h-[50px] items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-medium disabled:opacity-60"
          >
            <Download className="h-4 w-4 stroke-[2] text-[#0A84FF]" />
            <span>
              {isExportingPdf ? 'Generating Chart PDF…' : 'Download Chart PDF'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
