import type { GoatProfile, VetMemoryRule } from '../types';
import { formatShortMonthDay } from './noteParser';
import {
  evaluateGoatLoggedMedicinesPregnancySafety,
  evaluateSymptomFollowUp,
  getPregnancyTrackerStatus,
} from './unifiedIntelligence';
import { matchVetMemory } from './vetMemory';

export interface GoatActivityScan {
  statusTone: 'optimal' | 'due-soon' | 'overdue' | 'warning' | 'empty';
  lastGivenText: string;
  nextDueText: string;
  completedLine: string;
  nextRecommendedLine: string;
  repeatCycleLine: string | null;
  daysRemaining: number;
  nextMedicineName: string;
  exactDueDateLabel: string | null;
  noteSummaryText: string | null;
  pregnancySafetyWarning: string | null;
  symptomFollowUpLabel: string | null;
  symptomCheckDueDateLabel: string | null;
  symptomHoursRemaining: number | null;
  kiddingDaysRemaining: number | null;
  kiddingDueDateLabel: string | null;
  kiddingBadgeLabel: string | null;
  kiddingStageAlert: 'due-today' | 'prep-15d' | 'normal' | null;
  kiddingAlertText: string | null;
}

export function formatExactDateLabel(iso: string | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateDaysRemainingFromISO(
  dueDateISO: string | undefined,
  fallbackDays: number
): number {
  if (!dueDateISO) return Math.max(0, fallbackDays);
  const dueMs = new Date(dueDateISO).getTime();
  if (Number.isNaN(dueMs)) return Math.max(0, fallbackDays);

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const dueDateObj = new Date(dueMs);
  const startOfDueDay = new Date(
    dueDateObj.getFullYear(),
    dueDateObj.getMonth(),
    dueDateObj.getDate()
  ).getTime();

  return Math.round((startOfDueDay - startOfToday) / (1000 * 60 * 60 * 24));
}

export function formatRelativeDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const diffDays = Math.floor(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
      (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return formatShortMonthDay(iso);
}

export function scanGoatActivityAndHealth(
  goat: GoatProfile,
  vetRules: VetMemoryRule[]
): GoatActivityScan {
  const sortedMeds = [...goat.medicineLogs].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );
  const latestMed = sortedMeds[0];

  const sortedNotes = [...goat.notes].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );
  const latestNote = sortedNotes[0];

  const matchedLatestRule = latestMed
    ? matchVetMemory(latestMed.medicineName, vetRules) ||
      (latestMed.scannedLabelText
        ? matchVetMemory(latestMed.scannedLabelText, vetRules)
        : null)
    : null;

  let computedDueISO = goat.nextDueDateISO;
  if (!computedDueISO && latestMed) {
    const due = new Date(latestMed.timestampISO);
    const followUpDays =
      matchedLatestRule?.nextFollowUpMedicine &&
      matchedLatestRule?.nextFollowUpDays &&
      matchedLatestRule.nextFollowUpDays < latestMed.doseIntervalDays
        ? matchedLatestRule.nextFollowUpDays
        : latestMed.doseIntervalDays;
    due.setDate(due.getDate() + followUpDays);
    computedDueISO = due.toISOString();
  }

  const daysRemaining = calculateDaysRemainingFromISO(
    computedDueISO,
    goat.nextDoseDays
  );

  const nextMedicineName =
    goat.nextMedicineName ||
    matchedLatestRule?.nextFollowUpMedicine ||
    matchedLatestRule?.medicineName ||
    latestMed?.medicineName ||
    'Routine Deworming / Check';

  const exactDueDateLabel = formatExactDateLabel(computedDueISO);
  const completedDateLabel = latestMed
    ? formatExactDateLabel(latestMed.timestampISO)
    : null;

  const lastGivenText = latestMed
    ? `Given ${latestMed.medicineName} (${formatRelativeDayLabel(latestMed.timestampISO)})`
    : 'No medicine logged yet';

  const completedLine = latestMed
    ? `Completed: ${latestMed.medicineName} on ${completedDateLabel}`
    : 'No medicine completed yet — tap Add Medicine to start auto-tracking';

  const nextRecommendedLine = exactDueDateLabel
    ? `Next Recommended: ${nextMedicineName} on ${exactDueDateLabel}`
    : `Next Recommended: ${nextMedicineName} (in ${Math.max(0, daysRemaining)}d)`;

  let repeatCycleLine: string | null = null;
  if (
    goat.repeatMedicineName &&
    goat.repeatDueDateISO &&
    goat.repeatDueDateISO !== computedDueISO
  ) {
    const repeatDateLabel = formatExactDateLabel(goat.repeatDueDateISO);
    if (repeatDateLabel) {
      repeatCycleLine = `Repeat Cycle: ${goat.repeatMedicineName} due on ${repeatDateLabel}`;
    }
  }

  let nextDueText: string;
  if (!latestMed && goat.medicineLogs.length === 0) {
    nextDueText = `Due in ${Math.max(0, daysRemaining)}d · ${nextMedicineName}`;
  } else if (daysRemaining < 0) {
    nextDueText = `Overdue by ${Math.abs(daysRemaining)}d · ${nextMedicineName}`;
  } else if (daysRemaining === 0) {
    nextDueText = `Due today · ${nextMedicineName}`;
  } else {
    nextDueText = `${daysRemaining}d left · Next: ${nextMedicineName}`;
  }

  const noteSummaryText = latestNote
    ? `Note (${formatRelativeDayLabel(latestNote.timestampISO)}): ${latestNote.extractedLabel}`
    : null;

  const pregnancyCheck = evaluateGoatLoggedMedicinesPregnancySafety(
    goat,
    vetRules
  );
  const symptomFollowUp = evaluateSymptomFollowUp(goat);
  const kiddingStatus = getPregnancyTrackerStatus(goat);

  let statusTone: GoatActivityScan['statusTone'] = 'optimal';
  if (
    pregnancyCheck.hasContraindication ||
    symptomFollowUp.hasSymptomFollowUp ||
    kiddingStatus.stageAlert === 'due-today' ||
    latestNote?.sentiment === 'warning'
  ) {
    statusTone = 'warning';
  } else if (daysRemaining < 0) {
    statusTone = 'overdue';
  } else if (daysRemaining <= 3 || kiddingStatus.stageAlert === 'prep-15d') {
    statusTone = 'due-soon';
  } else if (!latestMed && !latestNote && !kiddingStatus.isPregnant) {
    statusTone = 'empty';
  }

  return {
    statusTone,
    lastGivenText,
    nextDueText,
    completedLine,
    nextRecommendedLine,
    repeatCycleLine,
    daysRemaining,
    nextMedicineName,
    exactDueDateLabel,
    noteSummaryText,
    pregnancySafetyWarning: pregnancyCheck.warningMessage,
    symptomFollowUpLabel: symptomFollowUp.hasSymptomFollowUp
      ? symptomFollowUp.symptomLabel
      : null,
    symptomCheckDueDateLabel: symptomFollowUp.symptomCheckDueISO
      ? formatExactDateLabel(symptomFollowUp.symptomCheckDueISO)
      : null,
    symptomHoursRemaining: symptomFollowUp.hoursUntilCheck,
    kiddingDaysRemaining: kiddingStatus.daysRemaining,
    kiddingDueDateLabel: kiddingStatus.expectedDateLabel,
    kiddingBadgeLabel: kiddingStatus.badgeLabel,
    kiddingStageAlert: kiddingStatus.stageAlert,
    kiddingAlertText: kiddingStatus.alertMessage,
  };
}
