import type { GoatProfile, VetMemoryRule } from '../types';
import { scanGoatActivityAndHealth } from './activityScanner';
import { evaluateSymptomFollowUp, getPregnancyTrackerStatus } from './unifiedIntelligence';
import { matchVetMemory } from './vetMemory';

export const REMINDER_DB_NAME = 'GoatCareRemindersDB';
export const REMINDER_DB_VERSION = 1;
export const REMINDER_STORE_NAME = 'reminders';
export const PERIODIC_SYNC_TAG = 'goat-care-daily-check';
export const PERIODIC_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface IndexedDbReminderRecord {
  id: string;
  goatRollNo: string;
  goatName: string;
  title: string;
  body: string;
  dueDateISO: string;
  notifiedDate: string | null;
}

export function getLocalTodayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolvePrimaryMedicineDueISO(
  goat: GoatProfile,
  vetRules: VetMemoryRule[]
): string {
  if (goat.nextDueDateISO) {
    return goat.nextDueDateISO;
  }

  const sortedMeds = [...goat.medicineLogs].sort(
    (a, b) => new Date(b.timestampISO).getTime() - new Date(a.timestampISO).getTime()
  );
  const latestMed = sortedMeds[0];

  if (latestMed) {
    const matched =
      matchVetMemory(latestMed.medicineName, vetRules) ||
      (latestMed.scannedLabelText
        ? matchVetMemory(latestMed.scannedLabelText, vetRules)
        : null);
    const due = new Date(latestMed.timestampISO);
    const followUpDays =
      matched?.nextFollowUpMedicine &&
      matched?.nextFollowUpDays &&
      matched.nextFollowUpDays < latestMed.doseIntervalDays
        ? matched.nextFollowUpDays
        : latestMed.doseIntervalDays;
    due.setDate(due.getDate() + followUpDays);
    return due.toISOString();
  }

  const fallback = new Date();
  fallback.setHours(9, 0, 0, 0);
  fallback.setDate(fallback.getDate() + Math.max(0, goat.nextDoseDays));
  return fallback.toISOString();
}

export function buildReminderRecordsFromHerd(
  goats: GoatProfile[],
  vetRules: VetMemoryRule[]
): IndexedDbReminderRecord[] {
  const records: IndexedDbReminderRecord[] = [];

  for (const goat of goats) {
    const scan = scanGoatActivityAndHealth(goat, vetRules);
    const primaryDueISO = resolvePrimaryMedicineDueISO(goat, vetRules);

    // 1. Primary Medicine Due Date / Follow-up Cycle
    if (goat.medicineLogs.length > 0 || goat.nextDueDateISO || goat.nextMedicineName) {
      records.push({
        id: `med-due:${goat.id}`,
        goatRollNo: goat.rollNo,
        goatName: goat.name,
        title: `Goat ${goat.rollNo} (${goat.name}) — Medicine Due`,
        body: `Scheduled dose: ${scan.nextMedicineName}${
          scan.exactDueDateLabel ? ` (Due ${scan.exactDueDateLabel})` : ''
        }.`,
        dueDateISO: primaryDueISO,
        notifiedDate: null,
      });
    }

    // 1b. Long-term Repeat Cycle (if distinct from shorter follow-up medicine)
    if (
      goat.repeatMedicineName &&
      goat.repeatDueDateISO &&
      goat.repeatDueDateISO !== primaryDueISO
    ) {
      records.push({
        id: `med-repeat:${goat.id}`,
        goatRollNo: goat.rollNo,
        goatName: goat.name,
        title: `Goat ${goat.rollNo} (${goat.name}) — Repeat Cycle Due`,
        body: `Repeat cycle scheduled for ${goat.repeatMedicineName}.`,
        dueDateISO: goat.repeatDueDateISO,
        notifiedDate: null,
      });
    }

    // 2. 150-Day Pregnancy: 15-Day Pre-Kidding Prep & Kidding Due Date
    const pregStatus = getPregnancyTrackerStatus(goat);
    if (pregStatus.isPregnant && pregStatus.expectedKiddingDateISO) {
      const expectedDate = new Date(pregStatus.expectedKiddingDateISO);
      if (!Number.isNaN(expectedDate.getTime())) {
        const prepDate = new Date(
          expectedDate.getFullYear(),
          expectedDate.getMonth(),
          expectedDate.getDate() - 15,
          9,
          0,
          0,
          0
        );

        records.push({
          id: `kidding-prep:${goat.id}`,
          goatRollNo: goat.rollNo,
          goatName: goat.name,
          title: `Goat ${goat.rollNo} (${goat.name}) — 15-Day Pre-Kidding Prep`,
          body: `Expected kidding on ${pregStatus.expectedDateLabel}. Begin mineral, calcium, and clean pen prep.`,
          dueDateISO: prepDate.toISOString(),
          notifiedDate: null,
        });

        records.push({
          id: `kidding-due:${goat.id}`,
          goatRollNo: goat.rollNo,
          goatName: goat.name,
          title: `Goat ${goat.rollNo} (${goat.name}) — Kidding Due`,
          body: `150-day expected kidding date reached (${pregStatus.expectedDateLabel}). Monitor closely.`,
          dueDateISO: pregStatus.expectedKiddingDateISO,
          notifiedDate: null,
        });
      }
    }

    // 3. 24-Hour Health Check triggered by sickness keywords in Normal Notes
    const symptom = evaluateSymptomFollowUp(goat);
    if (symptom.hasSymptomFollowUp && symptom.symptomCheckDueISO) {
      records.push({
        id: `symptom-24h:${goat.id}:${symptom.symptomNoteISO ?? 'latest'}`,
        goatRollNo: goat.rollNo,
        goatName: goat.name,
        title: `Goat ${goat.rollNo} (${goat.name}) — 24h Health Check`,
        body: `Follow-up health check needed for "${symptom.symptomLabel}" noted in Normal Notes.`,
        dueDateISO: symptom.symptomCheckDueISO,
        notifiedDate: null,
      });
    }
  }

  return records;
}

function openRemindersDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }

    try {
      const request = window.indexedDB.open(REMINDER_DB_NAME, REMINDER_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(REMINDER_STORE_NAME)) {
          db.createObjectStore(REMINDER_STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function syncRemindersToIndexedDB(
  goats: GoatProfile[],
  vetRules: VetMemoryRule[]
): Promise<number> {
  const db = await openRemindersDatabase();
  if (!db) return 0;

  const incoming = buildReminderRecordsFromHerd(goats, vetRules);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REMINDER_STORE_NAME, 'readwrite');
      const store = tx.objectStore(REMINDER_STORE_NAME);
      const getAllReq = store.getAll();

      getAllReq.onsuccess = () => {
        const existingList = Array.isArray(getAllReq.result)
          ? (getAllReq.result as IndexedDbReminderRecord[])
          : [];
        const existingById = new Map(existingList.map((item) => [item.id, item]));

        store.clear();
        for (const rec of incoming) {
          const prev = existingById.get(rec.id);
          const keepNotified =
            prev && prev.dueDateISO === rec.dueDateISO ? prev.notifiedDate : null;
          store.put({
            ...rec,
            notifiedDate: keepNotified,
          });
        }
      };

      tx.oncomplete = () => {
        db.close();
        resolve(incoming.length);
      };
      tx.onerror = () => {
        db.close();
        resolve(0);
      };
    } catch {
      db.close();
      resolve(0);
    }
  });
}

export async function markReminderNotifiedTodayInIndexedDB(
  reminderId: string
): Promise<void> {
  const db = await openRemindersDatabase();
  if (!db) return;

  const todayStr = getLocalTodayKey();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REMINDER_STORE_NAME, 'readwrite');
      const store = tx.objectStore(REMINDER_STORE_NAME);
      const req = store.get(reminderId);
      req.onsuccess = () => {
        const existing = req.result as IndexedDbReminderRecord | undefined;
        if (existing) {
          store.put({
            ...existing,
            notifiedDate: todayStr,
          });
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function registerAppServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', {
      scope: './',
    });
    return registration;
  } catch {
    return null;
  }
}

export async function registerPeriodicBackgroundSync(): Promise<{
  registered: boolean;
  reason?: string;
}> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { registered: false, reason: 'Service Worker unavailable' };
  }

  try {
    const registration =
      (await navigator.serviceWorker.getRegistration('./')) ||
      (await navigator.serviceWorker.ready);

    if (!registration) {
      return { registered: false, reason: 'No active service worker' };
    }

    const regWithSync = registration as ServiceWorkerRegistration & {
      periodicSync?: {
        register: (tag: string, opts: { minInterval: number }) => Promise<void>;
      };
      sync?: {
        register: (tag: string) => Promise<void>;
      };
    };

    if (regWithSync.sync) {
      try {
        await regWithSync.sync.register('goat-care-sync-check');
      } catch {
        // Ignore one-shot sync registration failure
      }
    }

    if (!regWithSync.periodicSync) {
      return {
        registered: false,
        reason: 'Periodic Background Sync not supported by this browser',
      };
    }

    await regWithSync.periodicSync.register(PERIODIC_SYNC_TAG, {
      minInterval: PERIODIC_SYNC_INTERVAL_MS,
    });
    return { registered: true };
  } catch {
    return {
      registered: false,
      reason: 'Periodic sync requires installed PWA / permission in this browser',
    };
  }
}
