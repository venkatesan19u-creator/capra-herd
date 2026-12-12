import type {
  GoatProfile,
  HealthNote,
  VetMemoryRule,
  WeightLog,
} from '../types';
import { matchVetMemory } from './vetMemory';

const PREGNANCY_PATTERNS = [
  /\bpregnant\b/i,
  /\bpregnancy\b/i,
  /\bgestation\b/i,
  /\bkidding\b/i,
  /\bbreeding\b/i,
  /\bconceived\b/i,
];

const SYMPTOM_PATTERNS = [
  /\bfever\b/i,
  /\bweak\b/i,
  /\bsick\b/i,
  /not eating/i,
  /low appetite/i,
  /letharg/i,
  /diarrhea/i,
  /\bcough\b/i,
  /\bbloat\b/i,
  /infection/i,
];

const RECOVERY_PATTERNS = [
  /\brecover/i,
  /\bhealed\b/i,
  /\bactive\b/i,
  /eating well/i,
  /\bimprov/i,
];

const SAFE_PREGNANCY_PHRASES = [
  'safe during pregnancy',
  '100% safe',
  'safe in pregnancy',
  'safe & supportive',
  'safe 4 weeks',
  'safe with gentle',
];

const CAUTION_PREGNANCY_PHRASES = [
  'avoid',
  'consult',
  'only on veterinary advice',
  'short course only',
  'first trimester',
  'late pregnancy',
  'teratogenic',
  'confirm gestational safety',
  'final 3',
];

export interface PregnancyCrossCheckResult {
  isPregnantInNotes: boolean;
  hasContraindication: boolean;
  medicineLabel: string;
  warningMessage: string | null;
}

export interface PregnancyTrackerStatus {
  isPregnant: boolean;
  breedingDateISO: string | null;
  expectedKiddingDateISO: string | null;
  expectedDateLabel: string | null;
  daysRemaining: number | null;
  stageAlert: 'due-today' | 'prep-15d' | 'normal' | null;
  badgeLabel: string | null;
  alertMessage: string | null;
}

export interface WeightGrowthSummary {
  sortedLogs: WeightLog[];
  latestKg: number | null;
  previousKg: number | null;
  deltaKg: number | null;
  latestDateISO: string | null;
}

export interface SymptomFollowUpResult {
  hasSymptomFollowUp: boolean;
  symptomLabel: string | null;
  symptomNoteISO: string | null;
  symptomCheckDueISO: string | null;
  isDueWithin24h: boolean;
  hoursUntilCheck: number | null;
}

export function getCombinedNoteText(note: HealthNote): string {
  return [note.title, note.text].filter(Boolean).join(' ').trim();
}

export function hasPregnancyKeywordInNote(note: HealthNote): boolean {
  const full = getCombinedNoteText(note);
  return PREGNANCY_PATTERNS.some((p) => p.test(full));
}

export function computeExpectedKiddingDateISO(breedingDateISO: string): string {
  const base = new Date(breedingDateISO);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 150);
    return fallback.toISOString();
  }
  const target = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + 150,
    12,
    0,
    0,
    0
  );
  return target.toISOString();
}

function calcDaysDiffFromToday(targetISO: string): number {
  const target = new Date(targetISO);
  const now = new Date();
  const startToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  return Math.round((startTarget - startToday) / (1000 * 60 * 60 * 24));
}

export function getPregnancyTrackerStatus(
  goat: GoatProfile | undefined
): PregnancyTrackerStatus {
  if (!goat || !goat.pregnancyStartDateISO) {
    return {
      isPregnant: false,
      breedingDateISO: null,
      expectedKiddingDateISO: null,
      expectedDateLabel: null,
      daysRemaining: null,
      stageAlert: null,
      badgeLabel: null,
      alertMessage: null,
    };
  }

  const expectedISO =
    goat.expectedKiddingDateISO ||
    computeExpectedKiddingDateISO(goat.pregnancyStartDateISO);
  const daysRemaining = calcDaysDiffFromToday(expectedISO);
  const d = new Date(expectedISO);
  const expectedDateLabel = Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

  let stageAlert: PregnancyTrackerStatus['stageAlert'] = 'normal';
  let badgeLabel = `Kidding in ${daysRemaining}d`;
  let alertMessage: string | null = null;

  if (daysRemaining < 0) {
    stageAlert = 'due-today';
    badgeLabel = `Kidding Overdue ${Math.abs(daysRemaining)}d`;
    alertMessage = `Expected kidding date passed (${Math.abs(
      daysRemaining
    )}d overdue) for ${goat.rollNo} ${goat.name}. Monitor closely for labor.`;
  } else if (daysRemaining === 0) {
    stageAlert = 'due-today';
    badgeLabel = 'Kidding Today';
    alertMessage = `Expected Kidding Due Today for ${goat.rollNo} ${goat.name} (150 days complete). Prepare clean bedding & clean water.`;
  } else if (daysRemaining <= 15) {
    stageAlert = 'prep-15d';
    badgeLabel = `Kidding in ${daysRemaining}d`;
    alertMessage = `Pre-Kidding Prep (${daysRemaining}d left): Provide Calcium, Mineral Tonic & extra concentrate feed for ${goat.rollNo} ${goat.name}.`;
  }

  return {
    isPregnant: true,
    breedingDateISO: goat.pregnancyStartDateISO,
    expectedKiddingDateISO: expectedISO,
    expectedDateLabel,
    daysRemaining,
    stageAlert,
    badgeLabel,
    alertMessage,
  };
}

export function getWeightGrowthSummary(goat: GoatProfile): WeightGrowthSummary {
  const logs = [...(goat.weightLogs ?? [])].sort(
    (a, b) => new Date(a.timestampISO).getTime() - new Date(b.timestampISO).getTime()
  );
  if (logs.length === 0) {
    return {
      sortedLogs: [],
      latestKg: null,
      previousKg: null,
      deltaKg: null,
      latestDateISO: null,
    };
  }
  const latest = logs[logs.length - 1];
  const previous = logs.length >= 2 ? logs[logs.length - 2] : null;
  const deltaKg = previous ? Number((latest.weightKg - previous.weightKg).toFixed(1)) : null;

  return {
    sortedLogs: logs,
    latestKg: latest.weightKg,
    previousKg: previous?.weightKg ?? null,
    deltaKg,
    latestDateISO: latest.timestampISO,
  };
}

export function isGoatPregnantFromNotes(goat: GoatProfile | undefined): boolean {
  if (!goat) return false;
  if (goat.pregnancyStartDateISO) return true;
  if (goat.notes.length === 0) return false;
  return goat.notes.some((note) => hasPregnancyKeywordInNote(note));
}

export function isRuleUnsafeOrCautionInPregnancy(rule: VetMemoryRule | null): boolean {
  if (!rule) return false;
  const safety = rule.pregnancySafety.toLowerCase();
  if (SAFE_PREGNANCY_PHRASES.some((safe) => safety.includes(safe))) {
    return false;
  }
  return CAUTION_PREGNANCY_PHRASES.some((caution) => safety.includes(caution));
}

export function evaluatePregnancyMedicineSafety(
  medicineInput: string,
  scannedLabelText: string | undefined,
  goat: GoatProfile | undefined,
  vetRules: VetMemoryRule[]
): PregnancyCrossCheckResult {
  const isPregnantInNotes = isGoatPregnantFromNotes(goat);
  if (!isPregnantInNotes) {
    return {
      isPregnantInNotes: false,
      hasContraindication: false,
      medicineLabel: medicineInput,
      warningMessage: null,
    };
  }

  const rule =
    matchVetMemory(medicineInput, vetRules) ||
    (scannedLabelText ? matchVetMemory(scannedLabelText, vetRules) : null);

  if (rule && isRuleUnsafeOrCautionInPregnancy(rule)) {
    return {
      isPregnantInNotes: true,
      hasContraindication: true,
      medicineLabel: rule.medicineName,
      warningMessage: `Pregnancy Safety Alert for ${goat?.rollNo ?? ''} ${
        goat?.name ?? ''
      }: Goat is pregnant. ${rule.medicineName} — ${rule.pregnancySafety}`,
    };
  }

  return {
    isPregnantInNotes: true,
    hasContraindication: false,
    medicineLabel: medicineInput,
    warningMessage: null,
  };
}

export function evaluateGoatLoggedMedicinesPregnancySafety(
  goat: GoatProfile,
  vetRules: VetMemoryRule[]
): PregnancyCrossCheckResult {
  const isPregnantInNotes = isGoatPregnantFromNotes(goat);
  if (!isPregnantInNotes) {
    return {
      isPregnantInNotes: false,
      hasContraindication: false,
      medicineLabel: '',
      warningMessage: null,
    };
  }

  const sortedMeds = [...goat.medicineLogs].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );

  for (const med of sortedMeds) {
    const check = evaluatePregnancyMedicineSafety(
      med.medicineName,
      med.scannedLabelText,
      goat,
      vetRules
    );
    if (check.hasContraindication) {
      return check;
    }
  }

  return {
    isPregnantInNotes: true,
    hasContraindication: false,
    medicineLabel: '',
    warningMessage: null,
  };
}

export function evaluateSymptomFollowUp(goat: GoatProfile): SymptomFollowUpResult {
  if (goat.notes.length === 0) {
    return {
      hasSymptomFollowUp: false,
      symptomLabel: null,
      symptomNoteISO: null,
      symptomCheckDueISO: null,
      isDueWithin24h: false,
      hoursUntilCheck: null,
    };
  }

  const sortedNotes = [...goat.notes].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );

  const latestSymptomNote = sortedNotes.find((n) => {
    const full = getCombinedNoteText(n);
    return SYMPTOM_PATTERNS.some((p) => p.test(full));
  });

  if (!latestSymptomNote) {
    return {
      hasSymptomFollowUp: false,
      symptomLabel: null,
      symptomNoteISO: null,
      symptomCheckDueISO: null,
      isDueWithin24h: false,
      hoursUntilCheck: null,
    };
  }

  const symptomTimeMs = new Date(latestSymptomNote.timestampISO).getTime();

  const newerRecoveryNote = sortedNotes.find((n) => {
    if (new Date(n.timestampISO).getTime() <= symptomTimeMs) return false;
    const full = getCombinedNoteText(n);
    return RECOVERY_PATTERNS.some((p) => p.test(full));
  });

  if (newerRecoveryNote) {
    return {
      hasSymptomFollowUp: false,
      symptomLabel: null,
      symptomNoteISO: null,
      symptomCheckDueISO: null,
      isDueWithin24h: false,
      hoursUntilCheck: null,
    };
  }

  const ageHours = (Date.now() - symptomTimeMs) / (1000 * 60 * 60);
  if (ageHours > 72) {
    return {
      hasSymptomFollowUp: false,
      symptomLabel: null,
      symptomNoteISO: null,
      symptomCheckDueISO: null,
      isDueWithin24h: false,
      hoursUntilCheck: null,
    };
  }

  const dueDateObj = new Date(symptomTimeMs + 24 * 60 * 60 * 1000);
  const hoursUntilCheck = Math.round(
    (dueDateObj.getTime() - Date.now()) / (1000 * 60 * 60)
  );

  return {
    hasSymptomFollowUp: true,
    symptomLabel: latestSymptomNote.extractedLabel || 'Symptom check',
    symptomNoteISO: latestSymptomNote.timestampISO,
    symptomCheckDueISO: dueDateObj.toISOString(),
    isDueWithin24h: hoursUntilCheck <= 24,
    hoursUntilCheck,
  };
}
