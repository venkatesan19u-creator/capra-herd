const CACHE_NAME = 'capra-shell-v3';
const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

const REMINDER_DB_NAME = 'GoatCareRemindersDB';
const REMINDER_DB_VERSION = 1;
const REMINDER_STORE_NAME = 'reminders';

function getLocalTodayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getLocalDateKeyFromISO(isoString) {
  if (!isoString) return '';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return String(isoString).slice(0, 10);
  }
  return getLocalTodayKey(parsed);
}

function openRemindersDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this worker'));
      return;
    }
    const request = indexedDB.open(REMINDER_DB_NAME, REMINDER_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(REMINDER_STORE_NAME)) {
        db.createObjectStore(REMINDER_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

function readAllReminders(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REMINDER_STORE_NAME, 'readonly');
    const store = tx.objectStore(REMINDER_STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
    req.onerror = () => reject(req.error || new Error('Failed to read reminders'));
  });
}

function writeReminderUpdate(db, record) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REMINDER_STORE_NAME, 'readwrite');
    const store = tx.objectStore(REMINDER_STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to update reminder'));
  });
}

function isReminderDueNow(reminder, todayStr, nowMs) {
  if (!reminder || !reminder.dueDateISO) return false;
  if (String(reminder.id || '').startsWith('symptom-24h:')) {
    const dueMs = Date.parse(reminder.dueDateISO);
    return Number.isFinite(dueMs) && dueMs <= nowMs;
  }
  const dueDateKey = getLocalDateKeyFromISO(reminder.dueDateISO);
  return Boolean(dueDateKey) && dueDateKey <= todayStr;
}

async function checkIndexedDBRemindersAndNotify() {
  try {
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission !== 'granted'
    ) {
      return 0;
    }

    const db = await openRemindersDB();
    try {
      const reminders = await readAllReminders(db);
      if (!reminders.length) return 0;

      const todayStr = getLocalTodayKey();
      const nowMs = Date.now();
      let sentCount = 0;

      for (const reminder of reminders) {
        if (!isReminderDueNow(reminder, todayStr, nowMs)) continue;
        if (reminder.notifiedDate === todayStr) continue;

        const title =
          reminder.title ||
          `Goat ${reminder.goatRollNo || ''} (${reminder.goatName || 'Herd'}) — Care Reminder`;
        const body =
          reminder.body || 'Open Capra to review scheduled care.';

        try {
          await self.registration.showNotification(title, {
            body,
            icon: './icon-192.png',
            badge: './icon-192.png',
            tag: reminder.id,
            renotify: true,
            vibrate: [200, 100, 200],
            data: { url: './' },
          });

          await writeReminderUpdate(db, {
            ...reminder,
            notifiedDate: todayStr,
          });
          sentCount += 1;
        } catch {
          // Ignore individual notification dispatch failure so remaining alerts still run
        }
      }

      return sentCount;
    } finally {
      db.close();
    }
  } catch {
    return 0;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_SHELL_ASSETS.map((assetUrl) => cache.add(assetUrl))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      ),
      self.clients.claim(),
      checkIndexedDBRemindersAndNotify(),
    ])
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Cache-first for Tesseract OCR / Google Fonts CDN assets
  if (
    url.origin !== self.location.origin &&
    (url.hostname === 'cdn.jsdelivr.net' ||
      url.hostname === 'fonts.googleapis.com' ||
      url.hostname === 'fonts.gstatic.com')
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const networkResp = await fetch(req);
          if (networkResp && (networkResp.ok || networkResp.type === 'opaque')) {
            cache.put(req, networkResp.clone());
          }
          return networkResp;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with cached app shell offline fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return resp;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match('./index.html')) ||
            (await cache.match('./')) ||
            Response.error()
          );
        })
    );
    return;
  }

  // Same-origin static assets & bundles: network-first with cache fallback for seamless dev & offline
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.ok && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return resp;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(req)) || Response.error();
      })
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'goat-care-daily-check') {
    event.waitUntil(checkIndexedDBRemindersAndNotify());
  }
});

self.addEventListener('sync', (event) => {
  if (!event.tag || event.tag.startsWith('goat-care')) {
    event.waitUntil(checkIndexedDBRemindersAndNotify());
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CHECK_REMINDERS_NOW') {
    event.waitUntil(checkIndexedDBRemindersAndNotify());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || './';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
