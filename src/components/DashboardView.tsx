import React, { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Baby,
  Bell,
  BellPlus,
  Check,
  CloudRain,
  FileText,
  Lock,
  Pencil,
  Pill,
  Plus,
  ScanLine,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type { GoatProfile, MedicineLog, VetMemoryRule } from '../types';
import { scanGoatActivityAndHealth } from '../utils/activityScanner';
import { formatDateBulletTime } from '../utils/noteParser';
import { getWeightGrowthSummary } from '../utils/unifiedIntelligence';
import type { WeatherHealthAlert } from '../utils/weatherAlerts';

interface DashboardViewProps {
  goats: GoatProfile[];
  vetRules: VetMemoryRule[];
  weatherAlert: WeatherHealthAlert | null;
  acknowledgedAlerts: Record<string, string>;
  hasPendingAlerts: boolean;
  onAcknowledgeAlert: (alertKey: string) => void;
  onOpenAddGoat: () => void;
  onEditGoat: (goat: GoatProfile) => void;
  onDeleteGoat: (goatId: string) => void;
  onOpenPregnancyTracker: (goat: GoatProfile) => void;
  onOpenAddMedicineForGoat: (goatId: string) => void;
  onEditMedicineLog: (log: MedicineLog) => void;
  onDeleteMedicineLog: (goatId: string, logId: string) => void;
  onOpenNotesForGoat: (goat: GoatProfile) => void;
  onOpenNotifications: () => void;
  onOpenBackupLock: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  goats,
  vetRules,
  weatherAlert,
  acknowledgedAlerts,
  hasPendingAlerts,
  onAcknowledgeAlert,
  onOpenAddGoat,
  onEditGoat,
  onDeleteGoat,
  onOpenPregnancyTracker,
  onOpenAddMedicineForGoat,
  onEditMedicineLog,
  onDeleteMedicineLog,
  onOpenNotesForGoat,
  onOpenNotifications,
  onOpenBackupLock,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmDeleteGoatId, setConfirmDeleteGoatId] = useState<string | null>(
    null
  );
  const [confirmDeleteMedKey, setConfirmDeleteMedKey] = useState<string | null>(
    null
  );

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const scannedGoats = goats.map((goat) => ({
    goat,
    scan: scanGoatActivityAndHealth(goat, vetRules),
  }));

  const urgentGoats = scannedGoats
    .filter(
      ({ goat, scan }) =>
        !acknowledgedAlerts[goat.id] &&
        (scan.daysRemaining <= 5 ||
          Boolean(scan.pregnancySafetyWarning) ||
          Boolean(scan.symptomFollowUpLabel) ||
          scan.kiddingStageAlert === 'due-today' ||
          scan.kiddingStageAlert === 'prep-15d')
    )
    .sort((a, b) => {
      const aPreg = a.scan.pregnancySafetyWarning ? 0 : 1;
      const bPreg = b.scan.pregnancySafetyWarning ? 0 : 1;
      if (aPreg !== bPreg) return aPreg - bPreg;

      const aKidDue = a.scan.kiddingStageAlert === 'due-today' ? 0 : 1;
      const bKidDue = b.scan.kiddingStageAlert === 'due-today' ? 0 : 1;
      if (aKidDue !== bKidDue) return aKidDue - bKidDue;

      const aSymp = a.scan.symptomFollowUpLabel ? 0 : 1;
      const bSymp = b.scan.symptomFollowUpLabel ? 0 : 1;
      if (aSymp !== bSymp) return aSymp - bSymp;

      const aKidPrep = a.scan.kiddingStageAlert === 'prep-15d' ? 0 : 1;
      const bKidPrep = b.scan.kiddingStageAlert === 'prep-15d' ? 0 : 1;
      if (aKidPrep !== bKidPrep) return aKidPrep - bKidPrep;

      return a.scan.daysRemaining - b.scan.daysRemaining;
    });

  const activeAlertItem = urgentGoats[0];
  const activeWeatherAlert =
    weatherAlert && !acknowledgedAlerts[weatherAlert.id] ? weatherAlert : null;

  const handleCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container || goats.length === 0) return;
    const center = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;
    goats.forEach((goat, idx) => {
      const el = cardRefs.current[goat.id];
      if (!el) return;
      const elCenter = el.offsetLeft + el.clientWidth / 2;
      const dist = Math.abs(center - elCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setActiveIndex(closestIdx);
  };

  const scrollToGoat = (index: number) => {
    const goat = goats[index];
    if (!goat) return;
    const el = cardRefs.current[goat.id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      setActiveIndex(index);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header with Quick + Add Goat Glass Button */}
      <header className="flex items-center justify-between gap-2 pt-1">
        <div className="min-w-0 flex items-center gap-2.5">
          <img
            src="./icon-192.png"
            alt="Capra"
            className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-2xl border border-white/25 object-cover shadow-[0_4px_14px_rgba(0,0,0,0.28)]"
          />
          <div className="min-w-0">
            <h1 className="ios-title text-[21px] sm:text-2xl font-semibold tracking-[-0.025em] text-white whitespace-nowrap leading-tight">
              Capra
            </h1>
            <p className="hidden min-[350px]:block text-[11px] sm:text-[12.5px] font-normal text-[#8E8E93] whitespace-nowrap leading-tight">
              Smart Herd Monitor
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAddGoat}
            className="ios-blue-btn flex items-center gap-1 rounded-full px-3.5 sm:px-4 py-2 text-xs font-medium min-h-[40px] sm:min-h-[44px] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2]" />
            <span>Add Goat</span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Open notifications and reminders"
            className="ios-pill relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full text-white transition active:scale-95"
          >
            <Bell className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px] stroke-[2]" />
            {hasPendingAlerts && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#30D158] ring-2 ring-[#1C1C1E]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBackupLock}
            aria-label="Open settings and backup"
            className="ios-pill flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full text-white transition active:scale-95"
          >
            <Lock className="h-[18px] w-[18px] sm:h-[19px] sm:w-[19px] stroke-[2]" />
          </button>
        </div>
      </header>

      {/* Urgent Unified Alert Pill (Pregnancy / Kidding / 24h Symptom / Medicine / Weather) */}
      {activeAlertItem ? (
        <div
          className={`ios-glass flex items-center justify-between gap-3 rounded-[26px] px-4 py-3 ${
            activeAlertItem.scan.pregnancySafetyWarning
              ? 'border-[#FF453A]/50 bg-[#FF453A]/15'
              : activeAlertItem.scan.symptomFollowUpLabel ||
                  activeAlertItem.scan.kiddingStageAlert === 'due-today'
                ? 'border-[#FF9F0A]/45 bg-[#FF9F0A]/12'
                : ''
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                activeAlertItem.scan.pregnancySafetyWarning
                  ? 'bg-[#FF453A]/20 text-[#FF453A]'
                  : activeAlertItem.scan.symptomFollowUpLabel ||
                      activeAlertItem.scan.kiddingStageAlert === 'due-today'
                    ? 'bg-[#FF9F0A]/20 text-[#FF9F0A]'
                    : activeAlertItem.scan.kiddingStageAlert === 'prep-15d'
                      ? 'bg-[#30D158]/20 text-[#30D158]'
                      : 'bg-[#30D158]/20 text-[#30D158]'
              }`}
            >
              {activeAlertItem.scan.pregnancySafetyWarning ||
              activeAlertItem.scan.symptomFollowUpLabel ? (
                <AlertTriangle className="h-5 w-5 stroke-[2]" />
              ) : activeAlertItem.scan.kiddingStageAlert === 'due-today' ||
                activeAlertItem.scan.kiddingStageAlert === 'prep-15d' ? (
                <Baby className="h-5 w-5 stroke-[2]" />
              ) : (
                <BellPlus className="h-5 w-5 stroke-[2]" />
              )}
            </div>

            {activeAlertItem.scan.pregnancySafetyWarning ? (
              <p className="text-[12.5px] sm:text-sm font-medium leading-snug text-white">
                {activeAlertItem.scan.pregnancySafetyWarning}
              </p>
            ) : activeAlertItem.scan.kiddingAlertText &&
              (activeAlertItem.scan.kiddingStageAlert === 'due-today' ||
                activeAlertItem.scan.kiddingStageAlert === 'prep-15d') ? (
              <p className="text-[12.5px] sm:text-sm font-medium leading-snug text-white">
                {activeAlertItem.scan.kiddingAlertText}
              </p>
            ) : activeAlertItem.scan.symptomFollowUpLabel ? (
              <p className="text-[12.5px] sm:text-sm font-medium leading-snug text-white">
                Goat {activeAlertItem.goat.rollNo} —{' '}
                <span className="font-semibold text-[#FF9F0A]">
                  24h Symptom Check ({activeAlertItem.scan.symptomFollowUpLabel})
                </span>{' '}
                {activeAlertItem.scan.symptomHoursRemaining !== null &&
                activeAlertItem.scan.symptomHoursRemaining <= 0
                  ? 'is due now.'
                  : activeAlertItem.scan.symptomCheckDueDateLabel
                    ? `scheduled for ${activeAlertItem.scan.symptomCheckDueDateLabel}.`
                    : 'scheduled within 24h.'}
                {activeAlertItem.scan.daysRemaining <= 5 && (
                  <>
                    {' '}
                    Next medicine:{' '}
                    <span className="font-semibold text-[#0A84FF]">
                      {activeAlertItem.scan.nextMedicineName}
                    </span>{' '}
                    ({activeAlertItem.scan.daysRemaining <= 0
                      ? 'due now'
                      : `${activeAlertItem.scan.daysRemaining}d`})
                  </>
                )}
              </p>
            ) : (
              <p className="text-[13px] sm:text-sm font-medium leading-snug text-white">
                Goat {activeAlertItem.goat.rollNo} —{' '}
                <span className="font-semibold text-[#0A84FF]">
                  {activeAlertItem.scan.nextMedicineName}
                </span>{' '}
                {activeAlertItem.scan.daysRemaining < 0 ? (
                  <span className="tabular-nums font-semibold text-[#FF453A]">
                    overdue by {Math.abs(activeAlertItem.scan.daysRemaining)}d
                  </span>
                ) : activeAlertItem.scan.daysRemaining === 0 ? (
                  <span className="font-semibold text-[#30D158]">due today</span>
                ) : (
                  <>
                    due in{' '}
                    <span className="tabular-nums font-semibold text-[#30D158]">
                      {activeAlertItem.scan.daysRemaining}{' '}
                      {activeAlertItem.scan.daysRemaining === 1 ? 'day' : 'days'}
                    </span>
                  </>
                )}
                . Have you bought the medicine?
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onAcknowledgeAlert(activeAlertItem.goat.id)}
            aria-label={`Acknowledge alert for ${activeAlertItem.goat.name}`}
            className="ios-emerald-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90"
          >
            <Check className="h-5 w-5 stroke-[2]" />
          </button>
        </div>
      ) : activeWeatherAlert ? (
        <div className="ios-glass flex items-center justify-between gap-3 rounded-[26px] border-[#0A84FF]/40 bg-[#0A84FF]/10 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0A84FF]/20 text-[#0A84FF]">
              <CloudRain className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0A84FF]">
                {activeWeatherAlert.headline}
              </p>
              <p className="text-[12px] sm:text-[13px] font-normal leading-snug text-white">
                {activeWeatherAlert.detail}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcknowledgeAlert(activeWeatherAlert.id)}
            aria-label="Acknowledge weather preventive alert"
            className="ios-emerald-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90"
          >
            <Check className="h-5 w-5 stroke-[2.25]" />
          </button>
        </div>
      ) : null}

      {/* 100% Clean Empty State OR Horizontal Side-Scrolling Goat Cards */}
      {goats.length === 0 ? (
        <section className="ios-glass rounded-[28px] p-7 sm:p-10 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 text-[#0A84FF]">
            <Plus className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="ios-title text-lg sm:text-xl font-semibold text-white">
              No Goats Registered Yet
            </h2>
            <p className="mx-auto max-w-sm text-xs sm:text-sm font-normal text-[#8E8E93] leading-relaxed">
              Add your first goat to start tracking medicines, clinical health notes,
              charts, and PDF reports offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddGoat}
            className="ios-blue-btn mx-auto inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold min-h-[48px]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Goat</span>
          </button>
        </section>
      ) : (
        <section aria-label="Goat Profiles Carousel" className="space-y-3">
          {/* Pagination Pills (#01, #02, #03...) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {goats.map((g, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => scrollToGoat(idx)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium tabular-nums transition min-h-[36px] shrink-0 ${
                      isSelected
                        ? 'ios-blue-btn'
                        : 'ios-pill text-[#8E8E93] hover:text-white'
                    }`}
                  >
                    {g.rollNo}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-light text-[#8E8E93] shrink-0 tabular-nums">
              {activeIndex + 1} / {goats.length}
            </span>
          </div>

          {/* Horizontal Side-Scrolling Snap Container */}
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar"
          >
            {scannedGoats.map(({ goat, scan }) => {
              const sortedLogs = [...goat.medicineLogs].sort(
                (a, b) =>
                  new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
              );
              const mother = goat.motherGoatId
                ? goats.find((g) => g.id === goat.motherGoatId)
                : undefined;
              const weightSummary = getWeightGrowthSummary(goat);

              const toneColor =
                scan.statusTone === 'overdue' || scan.statusTone === 'warning'
                  ? 'bg-[#FF453A]'
                  : scan.statusTone === 'due-soon'
                    ? 'bg-[#FF9F0A]'
                    : scan.statusTone === 'optimal'
                      ? 'bg-[#30D158]'
                      : 'bg-[#8E8E93]';

              return (
                <article
                  key={goat.id}
                  ref={(el) => {
                    cardRefs.current[goat.id] = el as HTMLDivElement | null;
                  }}
                  className="ios-glass w-[calc(100vw-2rem)] sm:w-[calc(100%-1.5rem)] max-w-[680px] shrink-0 snap-center rounded-[28px] p-4 sm:p-5 space-y-4"
                >
                  {/* Card Header: Profile Photo, Roll No + Prominent Name, Clean Subtitle, Corner Actions */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {goat.avatarUrl ? (
                        <img
                          src={goat.avatarUrl}
                          alt={goat.name}
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-full object-cover border border-white/30"
                        />
                      ) : (
                        <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/[0.08] text-sm sm:text-base font-light text-white tabular-nums">
                          {goat.rollNo}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 rounded-full bg-white/[0.12] border border-white/25 px-2.5 py-0.5 text-xs font-medium text-white tabular-nums">
                            {goat.rollNo}
                          </span>
                          <h2 className="ios-title truncate text-[18px] sm:text-xl font-semibold text-white leading-snug">
                            {goat.name}
                          </h2>
                        </div>
                        <p className="mt-1 text-xs sm:text-[13px] font-normal text-[#8E8E93] tabular-nums truncate">
                          {scan.daysRemaining < 0
                            ? `Overdue: ${Math.abs(scan.daysRemaining)}d`
                            : scan.daysRemaining === 0
                              ? 'Next Dose: Today'
                              : `Next Dose: ${scan.daysRemaining} ${
                                  scan.daysRemaining === 1 ? 'Day' : 'Days'
                                }`}{' '}
                          • {sortedLogs.length}{' '}
                          {sortedLogs.length === 1 ? 'Medicine' : 'Medicines'}
                          {weightSummary.latestKg !== null &&
                            ` • ${weightSummary.latestKg.toFixed(1)} kg`}
                        </p>
                        {(mother || scan.kiddingBadgeLabel) && (
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            {mother && (
                              <span className="font-semibold text-[#0A84FF]">
                                Kid of {mother.rollNo}
                              </span>
                            )}
                            {mother && scan.kiddingBadgeLabel && (
                              <span className="text-[#8E8E93]">·</span>
                            )}
                            {scan.kiddingBadgeLabel && (
                              <button
                                type="button"
                                onClick={() => onOpenPregnancyTracker(goat)}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                                  scan.kiddingStageAlert === 'due-today'
                                    ? 'border-[#FF9F0A]/50 bg-[#FF9F0A]/15 text-[#FF9F0A]'
                                    : 'border-[#30D158]/40 bg-[#30D158]/15 text-[#30D158]'
                                }`}
                              >
                                <Baby className="h-3 w-3" />
                                <span>{scan.kiddingBadgeLabel}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenNotesForGoat(goat)}
                        aria-label={`Open sticky notes for ${goat.rollNo} ${goat.name}`}
                        title={`Notes (${goat.notes.length})`}
                        className="ios-pill relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-white hover:text-[#30D158] transition active:scale-95"
                      >
                        <StickyNote
                          className={`h-4 w-4 stroke-[2] ${
                            goat.notes.length > 0 ? 'text-[#30D158]' : 'text-[#8E8E93]'
                          }`}
                        />
                        {goat.notes.length > 0 && (
                          <span className="ios-preserve-white absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#30D158] px-1 text-[10px] font-semibold leading-none text-white shadow-[0_0_10px_rgba(48,209,88,0.65)] tabular-nums">
                            {goat.notes.length}
                          </span>
                        )}
                      </button>

                      {confirmDeleteGoatId !== goat.id && (
                        <button
                          type="button"
                          onClick={() => onEditGoat(goat)}
                          aria-label={`Edit ${goat.name}`}
                          className="ios-pill flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-white hover:text-[#0A84FF]"
                        >
                          <Pencil className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2]" />
                        </button>
                      )}

                      {confirmDeleteGoatId === goat.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteGoat(goat.id);
                              setConfirmDeleteGoatId(null);
                            }}
                            className="rounded-full bg-[#FF453A] px-3 py-1.5 text-xs font-medium text-white min-h-[38px]"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGoatId(null)}
                            className="ios-pill rounded-full px-2.5 py-1.5 text-xs text-white min-h-[38px]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGoatId(goat.id)}
                          aria-label={`Delete ${goat.name}`}
                          className="ios-pill flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full text-[#8E8E93] hover:text-[#FF453A]"
                        >
                          <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2]" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Actions: Add Medicine & Notes Stadium Capsules */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenAddMedicineForGoat(goat.id)}
                      className="ios-blue-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4 stroke-[2]" />
                      <span>Add Medicine</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenNotesForGoat(goat)}
                      className="ios-pill flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap"
                    >
                      <FileText className="h-4 w-4 stroke-[2] text-[#30D158]" />
                      <span>Notes ({goat.notes.length})</span>
                    </button>
                  </div>

                  {/* Day-to-Day Activity & Health Scanner Strip */}
                  <div className="rounded-2xl border border-white/20 bg-white/[0.07] px-3.5 py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${toneColor}`}
                        />
                        <Activity className="h-3.5 w-3.5 shrink-0 stroke-[2] text-[#0A84FF]" />
                        <span className="text-[11.5px] font-medium text-[#8E8E93] truncate">
                          Activity &amp; Health Scanner
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenPregnancyTracker(goat)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0A84FF] hover:underline shrink-0"
                      >
                        <Baby className="h-3 w-3 stroke-[2]" />
                        <span>
                          {goat.pregnancyStartDateISO
                            ? 'Edit Breeding Date'
                            : 'Pregnancy Date'}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs font-normal text-white leading-snug">
                      {scan.completedLine}
                    </p>
                    <p className="text-[11.5px] font-medium text-[#30D158] leading-snug tabular-nums">
                      {scan.nextRecommendedLine}
                    </p>
                    {scan.repeatCycleLine && (
                      <p className="text-[11px] font-normal text-[#0A84FF] leading-snug tabular-nums">
                        {scan.repeatCycleLine}
                      </p>
                    )}
                    {scan.kiddingDueDateLabel && (
                      <p className="text-[11px] font-medium text-[#30D158] leading-snug tabular-nums">
                        Expected Kidding: {scan.kiddingDueDateLabel} (
                        {scan.kiddingBadgeLabel})
                      </p>
                    )}
                    {scan.noteSummaryText && (
                      <p className="text-[11px] font-normal text-[#8E8E93] leading-snug">
                        {scan.noteSummaryText}
                      </p>
                    )}
                    {scan.symptomFollowUpLabel && (
                      <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-[#FF9F0A]/40 bg-[#FF9F0A]/12 px-2.5 py-1.5 text-[11px] font-normal text-white">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FF9F0A]" />
                        <span className="leading-snug">
                          24h Health Check: {scan.symptomFollowUpLabel}
                          {scan.symptomCheckDueDateLabel
                            ? ` (${scan.symptomCheckDueDateLabel})`
                            : ''}
                        </span>
                      </div>
                    )}
                    {scan.pregnancySafetyWarning && (
                      <div className="mt-1 flex items-start gap-1.5 rounded-xl border border-[#FF453A]/50 bg-[#FF453A]/15 px-2.5 py-1.5 text-[11px] font-normal text-white">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FF453A] mt-0.5" />
                        <span className="leading-snug">
                          {scan.pregnancySafetyWarning}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Complete Medicine History inside Card */}
                  <div className="rounded-2xl border border-white/20 bg-white/[0.07] p-3.5 sm:p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Pill className="h-4 w-4 shrink-0 stroke-[2] text-[#0A84FF]" />
                        <h3 className="ios-title text-sm font-medium text-white whitespace-nowrap">
                          Medicine Log
                        </h3>
                      </div>
                      <span className="rounded-full bg-white/[0.1] border border-white/20 px-2.5 py-0.5 text-[11px] font-normal text-[#8E8E93] tabular-nums whitespace-nowrap">
                        {sortedLogs.length}{' '}
                        {sortedLogs.length === 1 ? 'record' : 'records'}
                      </span>
                    </div>

                    {sortedLogs.length === 0 ? (
                      <p className="text-xs font-normal text-[#8E8E93] py-2">
                        No medicine records logged yet. Tap &ldquo;Add Medicine&rdquo; above.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                        {sortedLogs.map((log) => {
                          const medKey = `${goat.id}:${log.id}`;
                          return (
                            <div
                              key={log.id}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-white/18 bg-white/[0.06] p-3"
                            >
                              {/* Left: Crisp 44x44 rounded-xl medicine photo thumbnail */}
                              {log.photoDataUrl ? (
                                <img
                                  src={log.photoDataUrl}
                                  alt={log.medicineName}
                                  referrerPolicy="no-referrer"
                                  className="h-11 w-11 shrink-0 rounded-xl object-cover border border-white/20"
                                />
                              ) : (
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0A84FF]/15 text-[#0A84FF]">
                                  <Pill className="h-5 w-5 stroke-[2]" />
                                </div>
                              )}

                              {/* Center: Medicine Name + Single Clean Date & Time Line */}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="truncate text-sm font-medium text-white leading-snug">
                                  {log.medicineName}
                                </p>
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <p className="truncate text-[11.5px] text-[#8E8E93] tabular-nums">
                                    {formatDateBulletTime(log.timestampISO)}
                                  </p>
                                  {log.scannedLabelText && (
                                    <span
                                      title={`Scanned Label: ${log.scannedLabelText}`}
                                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-wide text-[#0A84FF]"
                                    >
                                      <ScanLine className="h-2.5 w-2.5 stroke-[2]" />
                                      OCR
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Right: Compact Next Cycle Pill + Spaced Edit & Delete */}
                              {confirmDeleteMedKey === medKey ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteMedicineLog(goat.id, log.id);
                                      setConfirmDeleteMedKey(null);
                                    }}
                                    className="rounded-full bg-[#FF453A] px-2.5 py-1 text-[11px] font-medium text-white min-h-[34px]"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteMedKey(null)}
                                    className="ios-pill rounded-full px-2.5 py-1 text-[11px] text-white min-h-[34px]"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2 shrink-0">
                                  <span className="rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 px-2.5 py-0.5 text-[11px] font-medium text-[#0A84FF] tabular-nums whitespace-nowrap">
                                    Next: {log.doseIntervalDays}d
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => onEditMedicineLog(log)}
                                      aria-label={`Edit ${log.medicineName}`}
                                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/12 hover:text-[#0A84FF]"
                                    >
                                      <Pencil className="h-3.5 w-3.5 stroke-[2]" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteMedKey(medKey)}
                                      aria-label={`Delete ${log.medicineName}`}
                                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E93] hover:bg-red-500/15 hover:text-[#FF453A]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
