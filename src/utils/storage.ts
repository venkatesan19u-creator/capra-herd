import { EMPTY_APP_STATE } from '../data/seedData';
import type { HerdAppState, LedgerEntry } from '../types';

const STORAGE_KEY = 'smart_goat_care_state_v2';

function sanitizeLedgerEntries(entries: unknown): LedgerEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.filter(
    (item): item is LedgerEntry =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as LedgerEntry).id === 'string' &&
      ((item as LedgerEntry).type === 'expense' ||
        (item as LedgerEntry).type === 'income') &&
      typeof (item as LedgerEntry).category === 'string' &&
      typeof (item as LedgerEntry).amount === 'number' &&
      Number.isFinite((item as LedgerEntry).amount) &&
      typeof (item as LedgerEntry).dateISO === 'string'
  );
}

export function loadHerdState(): HerdAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(EMPTY_APP_STATE));
      return EMPTY_APP_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<HerdAppState>;
    if (!parsed || !Array.isArray(parsed.goats) || !parsed.settings) {
      return EMPTY_APP_STATE;
    }
    return {
      version: parsed.version ?? 2,
      goats: parsed.goats.map((g) => ({
        ...g,
        weightLogs: Array.isArray(g.weightLogs) ? g.weightLogs : [],
      })),
      ledgerEntries: sanitizeLedgerEntries(parsed.ledgerEntries),
      settings: {
        adminPin: parsed.settings.adminPin || '1234',
        notificationsEnabled: Boolean(parsed.settings.notificationsEnabled),
        acknowledgedAlerts: parsed.settings.acknowledgedAlerts ?? {},
        lastBackupISO: parsed.settings.lastBackupISO,
      },
    };
  } catch {
    return EMPTY_APP_STATE;
  }
}

export function saveHerdState(state: HerdAppState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Local storage limit reached. Try exporting a backup and clearing older medicine photos.',
    };
  }
}

export function getStorageUsageKB(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? '';
    return Math.round((raw.length * 2) / 1024);
  } catch {
    return 0;
  }
}

export function validateBackupJson(jsonText: string): HerdAppState | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<HerdAppState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.goats)) {
      return null;
    }
    const validGoats = parsed.goats.every(
      (g) =>
        typeof g.id === 'string' &&
        typeof g.rollNo === 'string' &&
        typeof g.name === 'string' &&
        Array.isArray(g.medicineLogs) &&
        Array.isArray(g.notes)
    );
    if (!validGoats) return null;

    return {
      version: parsed.version ?? 2,
      goats: parsed.goats.map((g) => ({
        ...g,
        weightLogs: Array.isArray(g.weightLogs) ? g.weightLogs : [],
      })),
      ledgerEntries: sanitizeLedgerEntries(parsed.ledgerEntries),
      settings: {
        adminPin: parsed.settings?.adminPin || '1234',
        notificationsEnabled: Boolean(parsed.settings?.notificationsEnabled),
        acknowledgedAlerts: parsed.settings?.acknowledgedAlerts ?? {},
        lastBackupISO: parsed.settings?.lastBackupISO,
      },
    };
  } catch {
    return null;
  }
}
