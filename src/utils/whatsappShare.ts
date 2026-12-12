import type { GoatProfile, VetMemoryRule } from '../types';
import { formatDisplayDateTime, formatShortMonthDay } from './noteParser';
import {
  getCombinedNoteText,
  getPregnancyTrackerStatus,
  getWeightGrowthSummary,
} from './unifiedIntelligence';

export function buildVetWhatsAppSummary(
  goat: GoatProfile,
  allGoats: GoatProfile[],
  _vetRules?: VetMemoryRule[]
): string {
  const lines: string[] = [];

  const mother = goat.motherGoatId
    ? allGoats.find((g) => g.id === goat.motherGoatId)
    : undefined;
  const headerLine = mother
    ? `*Capra — ${goat.rollNo} ${goat.name}* (Kid of ${mother.rollNo} ${mother.name})`
    : `*Capra — ${goat.rollNo} ${goat.name}*`;
  lines.push(headerLine);

  // Pregnancy / Kidding Status
  const preg = getPregnancyTrackerStatus(goat);
  if (preg.isPregnant && preg.badgeLabel) {
    lines.push(
      `Pregnancy: ${preg.badgeLabel}${
        preg.expectedDateLabel ? ` (Expected: ${preg.expectedDateLabel})` : ''
      }`
    );
  } else {
    lines.push('Pregnancy: Not marked pregnant');
  }

  // Latest Weight & Gain
  const weightSummary = getWeightGrowthSummary(goat);
  if (weightSummary.latestKg !== null) {
    const deltaText =
      weightSummary.deltaKg !== null
        ? ` (${weightSummary.deltaKg >= 0 ? '+' : ''}${weightSummary.deltaKg.toFixed(
            1
          )} kg)`
        : '';
    lines.push(`Latest Weight: ${weightSummary.latestKg.toFixed(1)} kg${deltaText}`);
  } else {
    lines.push('Latest Weight: Not logged yet');
  }

  // Recent Medicines with Date & Time
  lines.push('');
  lines.push('*Recent Medicines:*');
  const sortedMeds = [...goat.medicineLogs].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );
  if (sortedMeds.length === 0) {
    lines.push('• None logged');
  } else {
    for (const log of sortedMeds.slice(0, 5)) {
      lines.push(
        `• ${log.medicineName} — ${formatDisplayDateTime(log.timestampISO)} (Next: ${
          log.doseIntervalDays
        }d)`
      );
    }
  }

  // Recent Clinical Notes
  lines.push('');
  lines.push('*Recent Notes:*');
  const sortedNotes = [...goat.notes].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );
  if (sortedNotes.length === 0) {
    lines.push('• None logged');
  } else {
    for (const note of sortedNotes.slice(0, 4)) {
      const fullText = getCombinedNoteText(note);
      const preview =
        fullText.length > 90 ? `${fullText.slice(0, 87).trim()}...` : fullText;
      lines.push(
        `• ${formatShortMonthDay(note.timestampISO)}: ${preview || note.extractedLabel}`
      );
    }
  }

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(summaryText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
}
