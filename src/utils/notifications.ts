import type { GoatProfile, VetMemoryRule } from '../types';
import { scanGoatActivityAndHealth } from './activityScanner';
import {
  getLocalTodayKey,
  markReminderNotifiedTodayInIndexedDB,
  registerAppServiceWorker,
  registerPeriodicBackgroundSync,
  syncRemindersToIndexedDB,
} from './reminderDb';
import { evaluateSymptomFollowUp } from './unifiedIntelligence';
import {
  evaluateWeatherHealthAlert,
  type WeatherForecastCache,
} from './weatherAlerts';

export type BrowserNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const NOTIF_PROMPTED_KEY = 'smart_goat_care_notif_prompted_v1';
const NOTIF_SENT_KEY = 'smart_goat_care_notif_sent_v1';

export function getBrowserNotificationPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    localStorage.setItem(NOTIF_PROMPTED_KEY, '1');
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function ensureNotificationPermissionOnStartup(): Promise<BrowserNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    const alreadyPrompted = localStorage.getItem(NOTIF_PROMPTED_KEY);
    if (alreadyPrompted) {
      return Notification.permission;
    }
    localStorage.setItem(NOTIF_PROMPTED_KEY, '1');
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function triggerLocalNotification(
  title: string,
  body: string,
  tag = 'smart-goat-care-reminder'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
  } = {
    body,
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag,
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: './' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration('./')) ||
        (await registerAppServiceWorker());
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    try {
      new Notification(title, options);
      return true;
    } catch {
      return false;
    }
  }
}

export async function enableAndTestBackgroundNotification(
  goats: GoatProfile[],
  vetRules: VetMemoryRule[]
): Promise<{
  ok: boolean;
  permission: BrowserNotifPermission;
  periodicSyncRegistered: boolean;
  syncedCount: number;
  message: string;
}> {
  const permission = await requestBrowserNotificationPermission();
  if (permission === 'unsupported') {
    return {
      ok: false,
      permission,
      periodicSyncRegistered: false,
      syncedCount: 0,
      message: 'Notifications are not supported in this browser.',
    };
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      periodicSyncRegistered: false,
      syncedCount: 0,
      message:
        'Notification permission was denied. Allow notifications in browser or Android app settings.',
    };
  }

  await registerAppServiceWorker();
  const syncedCount = await syncRemindersToIndexedDB(goats, vetRules);
  const periodicResult = await registerPeriodicBackgroundSync();

  const firstGoat = goats[0];
  const title = 'Capra — Background Alerts Active';
  const body = firstGoat
    ? `Synced ${syncedCount} reminder${syncedCount === 1 ? '' : 's'} (including ${firstGoat.rollNo} ${firstGoat.name}) for closed-app alerts.`
    : 'Background reminder service is active. Add a goat to schedule offline alerts.';

  let shownViaSw = false;
  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration('./')) ||
        (await navigator.serviceWorker.ready);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: './icon-192.png',
          badge: './icon-192.png',
          tag: 'smart-goat-care-bg-test',
          data: { url: './' },
          ...({
            renotify: true,
            vibrate: [200, 100, 200],
          } as NotificationOptions),
        });
        shownViaSw = true;
      }
    }
  } catch {
    shownViaSw = false;
  }

  if (!shownViaSw) {
    shownViaSw = await triggerLocalNotification(title, body, 'smart-goat-care-bg-test');
  }

  if (!shownViaSw) {
    return {
      ok: false,
      permission,
      periodicSyncRegistered: periodicResult.registered,
      syncedCount,
      message:
        'Reminders synced to IndexedDB, but test notification was blocked in this preview frame. Open in a full browser tab or installed APK.',
    };
  }

  return {
    ok: true,
    permission,
    periodicSyncRegistered: periodicResult.registered,
    syncedCount,
    message: periodicResult.registered
      ? `Test notification sent! Synced ${syncedCount} reminder${syncedCount === 1 ? '' : 's'} & registered 6h background check.`
      : `Test notification sent via Service Worker! Synced ${syncedCount} reminder${syncedCount === 1 ? '' : 's'} to IndexedDB.`,
  };
}

export async function checkAndDispatchDueNotifications(
  goats: GoatProfile[],
  vetRules: VetMemoryRule[],
  weatherCache: WeatherForecastCache | null = null
): Promise<number> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 0;
  if (Notification.permission !== 'granted' || goats.length === 0) return 0;

  let sentMap: Record<string, string> = {};
  try {
    sentMap = JSON.parse(localStorage.getItem(NOTIF_SENT_KEY) || '{}') as Record<
      string,
      string
    >;
  } catch {
    sentMap = {};
  }

  const todayKey = getLocalTodayKey();
  let dispatched = 0;

  for (const goat of goats) {
    const scan = scanGoatActivityAndHealth(goat, vetRules);

    // 1. Medicine Due within 24 hours
    if (scan.daysRemaining <= 1) {
      const dedupeKey = `${goat.id}:${todayKey}:${scan.nextMedicineName}`;
      if (!sentMap[dedupeKey]) {
        const timingText =
          scan.daysRemaining < 0
            ? `overdue by ${Math.abs(scan.daysRemaining)} ${
                Math.abs(scan.daysRemaining) === 1 ? 'day' : 'days'
              }`
            : scan.daysRemaining === 0
              ? 'due today'
              : 'due within 24 hours';

        const ok = await triggerLocalNotification(
          `Goat ${goat.rollNo} (${goat.name}) — Medicine Due`,
          `Next scheduled medicine: ${scan.nextMedicineName} (${timingText}).`,
          `med-due:${goat.id}`
        );

        if (ok) {
          sentMap[dedupeKey] = new Date().toISOString();
          await markReminderNotifiedTodayInIndexedDB(`med-due:${goat.id}`);
          dispatched += 1;
        }
      }
    }

    // 2. Unified Symptom Follow-Up Check (24-hour health check triggered by Normal Notes)
    const symptomFollowUp = evaluateSymptomFollowUp(goat);
    if (
      symptomFollowUp.hasSymptomFollowUp &&
      symptomFollowUp.hoursUntilCheck !== null &&
      symptomFollowUp.hoursUntilCheck <= 0
    ) {
      const symptomKey = `${goat.id}:${todayKey}:symptom:${symptomFollowUp.symptomLabel}`;
      if (!sentMap[symptomKey]) {
        const reminderId = `symptom-24h:${goat.id}:${symptomFollowUp.symptomNoteISO ?? 'latest'}`;
        const ok = await triggerLocalNotification(
          `Goat ${goat.rollNo} (${goat.name}) — 24h Health Check`,
          `Follow-up needed for "${symptomFollowUp.symptomLabel}" noted in Normal Notes.`,
          reminderId
        );

        if (ok) {
          sentMap[symptomKey] = new Date().toISOString();
          await markReminderNotifiedTodayInIndexedDB(reminderId);
          dispatched += 1;
        }
      }
    }

    // 3. 150-Day Kidding Alert (15-day prep & due date)
    if (
      scan.kiddingDaysRemaining !== null &&
      (scan.kiddingDaysRemaining === 15 || scan.kiddingDaysRemaining <= 0)
    ) {
      const kiddingKey = `${goat.id}:${todayKey}:kidding:${scan.kiddingStageAlert}`;
      if (!sentMap[kiddingKey] && scan.kiddingAlertText) {
        const reminderId =
          scan.kiddingDaysRemaining <= 0
            ? `kidding-due:${goat.id}`
            : `kidding-prep:${goat.id}`;
        const ok = await triggerLocalNotification(
          scan.kiddingDaysRemaining <= 0
            ? `Goat ${goat.rollNo} — Kidding Due`
            : `Goat ${goat.rollNo} — 15-Day Pre-Kidding Prep`,
          scan.kiddingAlertText,
          reminderId
        );
        if (ok) {
          sentMap[kiddingKey] = new Date().toISOString();
          await markReminderNotifiedTodayInIndexedDB(reminderId);
          dispatched += 1;
        }
      }
    }
  }

  // 4. Weather & Seasonal Monsoon Disease Prevention Alert
  const weatherAlert = evaluateWeatherHealthAlert(goats, vetRules, weatherCache);
  if (weatherAlert && weatherAlert.severity === 'rain') {
    const weatherKey = `${todayKey}:weather:${weatherAlert.id}`;
    if (!sentMap[weatherKey]) {
      const ok = await triggerLocalNotification(
        weatherAlert.headline,
        weatherAlert.detail,
        `weather-alert-${todayKey}`
      );
      if (ok) {
        sentMap[weatherKey] = new Date().toISOString();
        dispatched += 1;
      }
    }
  }

  if (dispatched > 0) {
    try {
      const entries = Object.entries(sentMap).slice(-80);
      localStorage.setItem(NOTIF_SENT_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Ignore storage error
    }
  }

  return dispatched;
}
