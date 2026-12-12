export type NoteSentiment = 'positive' | 'neutral' | 'warning';

export interface MedicineLog {
  id: string;
  goatId: string;
  medicineName: string;
  timestampISO: string;
  photoDataUrl?: string;
  scannedLabelText?: string;
  doseIntervalDays: number;
  notes?: string;
}

export interface WeightLog {
  id: string;
  goatId: string;
  weightKg: number;
  timestampISO: string;
  notes?: string;
}

export interface HealthNote {
  id: string;
  goatId: string;
  title?: string;
  text: string;
  timestampISO: string;
  extractedLabel: string;
  sentiment: NoteSentiment;
  scoreImpact: number;
}

export type VetMedicineCategory =
  | 'dewormer'
  | 'vaccine'
  | 'antibiotic'
  | 'mineral'
  | 'antipyretic'
  | 'other';

export interface VetMemoryRule {
  id: string;
  medicineName: string;
  aliases: string[];
  category: VetMedicineCategory;
  repeatIntervalDays: number;
  dosageFrequency: string;
  pregnancySafety: string;
  nextFollowUpMedicine?: string;
  nextFollowUpDays?: number;
  source: string;
  pubChemCid?: string;
}

export interface VetMemoryState {
  rules: VetMemoryRule[];
  lastSyncedISO?: string;
  lastSyncSource?: string;
  lastAutoSyncStatus?: string;
}

export interface GoatProfile {
  id: string;
  rollNo: string; // e.g. "#01"
  name: string; // e.g. "Daisy"
  gender: 'Female Goat' | 'Male Goat' | 'Kid';
  ageLabel: string; // e.g. "Age: 2 Yrs"
  statusTag: string; // e.g. "Pregnant", "Healthy", "Lactating"
  accentColor: 'teal' | 'emerald' | 'blue';
  avatarUrl: string;
  motherGoatId?: string;
  pregnancyStartDateISO?: string;
  expectedKiddingDateISO?: string;
  nextDoseDays: number;
  nextDueDateISO?: string;
  nextMedicineName?: string;
  repeatMedicineName?: string;
  repeatDueDateISO?: string;
  baseHealthScore: number;
  medicineLogs: MedicineLog[];
  weightLogs?: WeightLog[];
  notes: HealthNote[];
}

export type LedgerEntryType = 'expense' | 'income';

export interface LedgerEntry {
  id: string;
  type: LedgerEntryType;
  category: string;
  amount: number;
  note: string;
  dateISO: string;
  goatId?: string;
}

export interface AppSettings {
  adminPin: string;
  notificationsEnabled: boolean;
  acknowledgedAlerts: Record<string, string>; // goatId -> ISO date acknowledged
  lastBackupISO?: string;
}

export interface HerdAppState {
  version: number;
  goats: GoatProfile[];
  ledgerEntries?: LedgerEntry[];
  settings: AppSettings;
}

export type BottomTab = 'home' | 'schedule' | 'medicine' | 'chart';

export interface ChartTimelinePoint {
  id: string;
  dateISO: string;
  label: string;
  score: number;
  activityBar: number;
  annotation?: string;
  sentiment?: NoteSentiment;
}
