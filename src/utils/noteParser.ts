import type { ChartTimelinePoint, GoatProfile, HealthNote, NoteSentiment } from '../types';

interface KeywordRule {
  patterns: RegExp[];
  label: string;
  sentiment: NoteSentiment;
  scoreImpact: number;
}

const CLINICAL_NOTE_RULES: KeywordRule[] = [
  {
    patterns: [
      /active\s*&?\s*healthy/i,
      /\bactive\b/i,
      /energetic/i,
      /playful/i,
      /\bhealthy\b/i,
    ],
    label: 'Active & healthy',
    sentiment: 'positive',
    scoreImpact: 4,
  },
  {
    patterns: [
      /good appetite/i,
      /eating well/i,
      /appetite/i,
      /grazing well/i,
      /\bfeeding well\b/i,
    ],
    label: 'Good appetite',
    sentiment: 'positive',
    scoreImpact: 3,
  },
  {
    patterns: [
      /recover/i,
      /improv/i,
      /\bbetter\b/i,
      /healed/i,
    ],
    label: 'Recovering well',
    sentiment: 'positive',
    scoreImpact: 3,
  },
  {
    patterns: [
      /pregnant/i,
      /pregnancy/i,
      /gestation/i,
      /kidding/i,
    ],
    label: 'Pregnancy care',
    sentiment: 'neutral',
    scoreImpact: 1,
  },
  {
    patterns: [
      /deworm/i,
      /vaccin/i,
      /albendazole/i,
      /fenbendazole/i,
      /ivermectin/i,
      /dose given/i,
    ],
    label: 'Medication logged',
    sentiment: 'positive',
    scoreImpact: 2,
  },
  {
    patterns: [
      /\bfever\b/i,
      /temperature/i,
      /hot ears/i,
    ],
    label: 'Fever observed',
    sentiment: 'warning',
    scoreImpact: -10,
  },
  {
    patterns: [
      /letharg/i,
      /\bweak\b/i,
      /tired/i,
      /low appetite/i,
      /not eating/i,
    ],
    label: 'Low energy / appetite',
    sentiment: 'warning',
    scoreImpact: -8,
  },
  {
    patterns: [
      /\bcough\b/i,
      /diarrhea/i,
      /limp/i,
      /bloat/i,
      /infection/i,
    ],
    label: 'Symptom flagged',
    sentiment: 'warning',
    scoreImpact: -11,
  },
];

function extractSummaryFallback(rawText: string): string {
  const asciiOnly = rawText.replace(/[^\x20-\x7E]/g, '').trim();
  if (asciiOnly.length >= 3) {
    return asciiOnly.length > 26 ? `${asciiOnly.slice(0, 24)}…` : asciiOnly;
  }
  return rawText.length > 22 ? `${rawText.slice(0, 20)}…` : rawText;
}

export function analyzeClinicalNote(rawText: string): {
  extractedLabel: string;
  sentiment: NoteSentiment;
  scoreImpact: number;
} {
  const text = rawText.trim();
  if (!text) {
    return { extractedLabel: 'Routine check', sentiment: 'neutral', scoreImpact: 0 };
  }

  const matchedRules = CLINICAL_NOTE_RULES.filter((rule) =>
    rule.patterns.some((pattern) => pattern.test(text))
  );

  if (matchedRules.length === 0) {
    return {
      extractedLabel: extractSummaryFallback(text),
      sentiment: 'neutral',
      scoreImpact: 1,
    };
  }

  // Prioritize warnings if any warning symptom is present, otherwise top positive match
  const warningRule = matchedRules.find((r) => r.sentiment === 'warning');
  const primary = warningRule ?? matchedRules[0];
  const totalImpact = matchedRules.reduce((sum, r) => sum + r.scoreImpact, 0);

  return {
    extractedLabel: primary.label,
    sentiment: primary.sentiment,
    scoreImpact: Math.max(-18, Math.min(8, totalImpact)),
  };
}

export function computeGoatHealthScore(goat: GoatProfile): number {
  const noteDelta = goat.notes.reduce((sum, n) => sum + n.scoreImpact, 0);
  const overduePenalty = goat.nextDoseDays <= 0 ? -6 : 0;
  const raw = goat.baseHealthScore + noteDelta + overduePenalty;
  return Math.max(45, Math.min(99, Math.round(raw)));
}

export function getHealthStatusMeta(score: number): {
  label: string;
  dotColor: string;
  textColor: string;
} {
  if (score >= 88) {
    return { label: 'Optimal', dotColor: '#30D158', textColor: 'text-[#30D158]' };
  }
  if (score >= 72) {
    return { label: 'Stable', dotColor: '#0A84FF', textColor: 'text-[#0A84FF]' };
  }
  return { label: 'Attention', dotColor: '#FF9F0A', textColor: 'text-[#FF9F0A]' };
}

export function formatShortMonthDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDisplayDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return (
    date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) +
    ', ' +
    date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  );
}

export function formatDateBulletTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return (
    date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) +
    ' • ' +
    date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  );
}

export function buildGoatHealthSeries(goat: GoatProfile): ChartTimelinePoint[] {
  const sortedNotes = [...goat.notes].sort(
    (a, b) => new Date(a.timestampISO).getTime() - new Date(b.timestampISO).getTime()
  );

  const finalScore = computeGoatHealthScore(goat);

  if (sortedNotes.length === 0) {
    return [
      {
        id: `${goat.id}-baseline`,
        dateISO: new Date().toISOString(),
        label: 'Baseline',
        score: goat.baseHealthScore,
        activityBar: 16,
      },
      {
        id: `${goat.id}-now`,
        dateISO: new Date().toISOString(),
        label: 'Now',
        score: finalScore,
        activityBar: 20,
      },
    ];
  }

  let running = goat.baseHealthScore;
  const notePoints: ChartTimelinePoint[] = sortedNotes.map((note) => {
    running = Math.max(50, Math.min(99, running + note.scoreImpact));
    const shortDate = formatShortMonthDay(note.timestampISO);
    return {
      id: note.id,
      dateISO: note.timestampISO,
      label: shortDate,
      score: running,
      activityBar: note.sentiment === 'warning' ? 34 : 26,
      annotation: `${shortDate}: ${note.extractedLabel}`,
      sentiment: note.sentiment,
    };
  });

  return [
    {
      id: `${goat.id}-start`,
      dateISO: sortedNotes[0].timestampISO,
      label: 'Start',
      score: goat.baseHealthScore,
      activityBar: 14,
    },
    ...notePoints,
    {
      id: `${goat.id}-now`,
      dateISO: new Date().toISOString(),
      label: 'Now',
      score: finalScore,
      activityBar: 22,
    },
  ];
}
