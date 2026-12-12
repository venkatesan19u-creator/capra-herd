import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Home, LineChart, Pill } from 'lucide-react';
import { AllGoatsChartView } from './components/AllGoatsChartView';
import { DashboardView } from './components/DashboardView';
import { GoatNotesScreen } from './components/GoatNotesScreen';
import {
  AddMedicineModal,
  BackupLockModal,
  GoatFormModal,
  LogWeightModal,
  NotificationsModal,
  PregnancyDatePromptModal,
} from './components/Modals';
import { OfflineIndicator } from './components/PWABanners';
import {
  MedicineLogbookView,
  ScheduleView,
} from './components/ScheduleMedicineViews';
import { EMPTY_APP_STATE } from './data/seedData';
import type {
  BottomTab,
  GoatProfile,
  HealthNote,
  HerdAppState,
  LedgerEntry,
  MedicineLog,
  VetMemoryState,
  WeightLog,
} from './types';
import {
  calculateDaysRemainingFromISO,
  scanGoatActivityAndHealth,
} from './utils/activityScanner';
import {
  checkAndDispatchDueNotifications,
  ensureNotificationPermissionOnStartup,
  triggerLocalNotification,
} from './utils/notifications';
import {
  registerPeriodicBackgroundSync,
  syncRemindersToIndexedDB,
} from './utils/reminderDb';
import { generateChartOnlyHerdPdf, generateGoatPdfReport } from './utils/pdfReport';
import { loadHerdState, saveHerdState } from './utils/storage';
import {
  loadThemePreference,
  resolveActiveTheme,
  saveThemePreference,
  type StoredThemePreference,
} from './utils/theme';
import {
  computeExpectedKiddingDateISO,
  evaluateGoatLoggedMedicinesPregnancySafety,
  evaluatePregnancyMedicineSafety,
  evaluateSymptomFollowUp,
  hasPregnancyKeywordInNote,
} from './utils/unifiedIntelligence';
import {
  loadVetMemory,
  matchVetMemory,
  runAutomaticBackgroundVetSync,
  saveVetMemory,
} from './utils/vetMemory';
import {
  evaluateWeatherHealthAlert,
  loadCachedWeatherForecast,
  refreshWeatherForecastSilently,
  type WeatherForecastCache,
} from './utils/weatherAlerts';

export default function App() {
  const [appState, setAppState] = useState<HerdAppState>(() => loadHerdState());
  const [vetMemory, setVetMemory] = useState<VetMemoryState>(() => loadVetMemory());
  const [weatherCache, setWeatherCache] = useState<WeatherForecastCache | null>(
    () => loadCachedWeatherForecast()
  );
  const [themePref, setThemePref] = useState<StoredThemePreference>(() =>
    loadThemePreference()
  );
  const [activeTab, setActiveTab] = useState<BottomTab>('home');

  const [isAddGoatOpen, setIsAddGoatOpen] = useState(false);
  const [editingGoat, setEditingGoat] = useState<GoatProfile | null>(null);
  const [addMedicineGoatId, setAddMedicineGoatId] = useState<string | null>(null);
  const [editingMedicineLog, setEditingMedicineLog] = useState<MedicineLog | null>(null);
  const [isAddMedicineModalOpen, setIsAddMedicineModalOpen] = useState(false);
  const [notesGoatId, setNotesGoatId] = useState<string | null>(null);
  const [weightModalGoatId, setWeightModalGoatId] = useState<string | null>(null);
  const [pregnancyPrompt, setPregnancyPrompt] = useState<{
    goatId: string;
    fromNote: boolean;
  } | null>(null);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const activeTheme = resolveActiveTheme(themePref);
  const lookedUpTermsRef = useRef<Set<string>>(new Set());
  const vetMemoryRef = useRef(vetMemory);
  vetMemoryRef.current = vetMemory;

  useEffect(() => {
    saveThemePreference(themePref);
    document.body.style.backgroundColor = activeTheme.bgColor;
    document.body.style.color = activeTheme.isLight ? '#111827' : '#ffffff';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', activeTheme.bgColor);
    }
  }, [themePref, activeTheme.bgColor, activeTheme.isLight]);

  useEffect(() => {
    const res = saveHerdState(appState);
    if (!res.ok && res.error) {
      setToastMsg(res.error);
    }
  }, [appState]);

  useEffect(() => {
    saveVetMemory(vetMemory);
  }, [vetMemory]);

  // Automatic Background Vet Memory Sync + Silent Open-Meteo Weather Forecast Refresh
  useEffect(() => {
    let cancelled = false;
    const performSync = async (force = false) => {
      const [synced, weather] = await Promise.all([
        runAutomaticBackgroundVetSync(vetMemoryRef.current, { force }),
        refreshWeatherForecastSilently(force),
      ]);
      if (!cancelled && synced) {
        setVetMemory(synced);
      }
      if (!cancelled && weather) {
        setWeatherCache(weather);
      }
    };

    void performSync(false);

    const handleOnline = () => {
      void performSync(true);
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Sync every active reminder (medicines, 150d pregnancy, 24h note checks) to IndexedDB for closed-app SW access
  useEffect(() => {
    void syncRemindersToIndexedDB(appState.goats, vetMemory.rules);
  }, [appState.goats, vetMemory.rules]);

  // Exact-Date Automated Notification Engine (startup permission + periodicSync + visibility check)
  useEffect(() => {
    void ensureNotificationPermissionOnStartup().then((perm) => {
      if (perm === 'granted') {
        void registerPeriodicBackgroundSync();
        setAppState((prev) =>
          prev.settings.notificationsEnabled
            ? prev
            : {
                ...prev,
                settings: { ...prev.settings, notificationsEnabled: true },
              }
        );
      }
    });
  }, []);

  useEffect(() => {
    const runDueCheck = () => {
      void checkAndDispatchDueNotifications(
        appState.goats,
        vetMemory.rules,
        weatherCache
      );
    };

    runDueCheck();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runDueCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(runDueCheck, 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [appState.goats, vetMemory.rules, weatherCache]);

  const handleAutoLookupMedicine = useCallback((medicineName: string) => {
    const key = medicineName.trim().toLowerCase();
    if (!key || lookedUpTermsRef.current.has(key)) return;
    lookedUpTermsRef.current.add(key);

    void runAutomaticBackgroundVetSync(vetMemoryRef.current, {
      lookupTerm: medicineName.trim(),
    }).then((updated) => {
      if (updated) {
        setVetMemory(updated);
      }
    });
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const weatherAlert = useMemo(
    () => evaluateWeatherHealthAlert(appState.goats, vetMemory.rules, weatherCache),
    [appState.goats, vetMemory.rules, weatherCache]
  );

  const hasPendingAlerts =
    appState.goats.some((g) => {
      if (appState.settings.acknowledgedAlerts[g.id]) return false;
      const scan = scanGoatActivityAndHealth(g, vetMemory.rules);
      return (
        scan.daysRemaining <= 5 ||
        Boolean(scan.pregnancySafetyWarning) ||
        Boolean(scan.symptomFollowUpLabel) ||
        scan.kiddingStageAlert === 'due-today' ||
        scan.kiddingStageAlert === 'prep-15d'
      );
    }) ||
    Boolean(weatherAlert && !appState.settings.acknowledgedAlerts[weatherAlert.id]);

  const maxRollNumber = appState.goats.reduce((max, g) => {
    const parsed = parseInt(g.rollNo.replace(/\D/g, ''), 10);
    return Number.isNaN(parsed) ? max : Math.max(max, parsed);
  }, 0);
  const suggestedNextRollNo = `#${String(maxRollNumber + 1).padStart(2, '0')}`;

  const activeNotesGoat =
    appState.goats.find((g) => g.id === notesGoatId) ?? null;
  const activeWeightGoat =
    appState.goats.find((g) => g.id === weightModalGoatId) ?? null;
  const activePregnancyGoat =
    appState.goats.find((g) => g.id === pregnancyPrompt?.goatId) ?? null;

  const handleAcknowledgeAlert = (alertKey: string) => {
    setAppState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        acknowledgedAlerts: {
          ...prev.settings.acknowledgedAlerts,
          [alertKey]: new Date().toISOString(),
        },
      },
    }));
    showToast('Alert acknowledged.');
  };

  const handleSaveGoat = (goat: GoatProfile) => {
    setAppState((prev) => {
      const exists = prev.goats.some((g) => g.id === goat.id);
      const nextGoats = exists
        ? prev.goats.map((g) => (g.id === goat.id ? goat : g))
        : [...prev.goats, goat];
      return { ...prev, goats: nextGoats };
    });
    setIsAddGoatOpen(false);
    setEditingGoat(null);
    showToast(`${goat.rollNo} ${goat.name} saved.`);
  };

  const handleDeleteGoat = (goatId: string) => {
    setAppState((prev) => ({
      ...prev,
      goats: prev.goats.filter((g) => g.id !== goatId),
    }));
    setEditingGoat(null);
    if (notesGoatId === goatId) setNotesGoatId(null);
    if (weightModalGoatId === goatId) setWeightModalGoatId(null);
    if (pregnancyPrompt?.goatId === goatId) setPregnancyPrompt(null);
    showToast('Goat profile deleted.');
  };

  const handleSaveBreedingDate = (
    goatId: string,
    breedingDateISO: string | null
  ) => {
    setAppState((prev) => {
      const nextAck = { ...prev.settings.acknowledgedAlerts };
      delete nextAck[goatId];
      return {
        ...prev,
        settings: { ...prev.settings, acknowledgedAlerts: nextAck },
        goats: prev.goats.map((g) => {
          if (g.id !== goatId) return g;
          if (!breedingDateISO) {
            return {
              ...g,
              pregnancyStartDateISO: undefined,
              expectedKiddingDateISO: undefined,
              statusTag: 'Healthy',
            };
          }
          const expectedKiddingDateISO =
            computeExpectedKiddingDateISO(breedingDateISO);
          return {
            ...g,
            pregnancyStartDateISO: breedingDateISO,
            expectedKiddingDateISO,
            statusTag: 'Pregnant',
          };
        }),
      };
    });
    showToast(
      breedingDateISO
        ? '150-day pregnancy & kidding countdown saved.'
        : 'Pregnancy date cleared.'
    );
  };

  const handleSaveWeightLog = (goatId: string, weightLog: WeightLog) => {
    setAppState((prev) => ({
      ...prev,
      goats: prev.goats.map((g) =>
        g.id === goatId
          ? { ...g, weightLogs: [...(g.weightLogs ?? []), weightLog] }
          : g
      ),
    }));
    showToast(`Weight ${weightLog.weightKg.toFixed(1)} kg saved.`);
  };

  const handleDeleteWeightLog = (goatId: string, weightLogId: string) => {
    setAppState((prev) => ({
      ...prev,
      goats: prev.goats.map((g) =>
        g.id === goatId
          ? {
              ...g,
              weightLogs: (g.weightLogs ?? []).filter(
                (w) => w.id !== weightLogId
              ),
            }
          : g
      ),
    }));
    showToast('Weight record deleted.');
  };

  const handleSaveMedicineLog = (goatId: string, log: MedicineLog) => {
    const matchedRule =
      matchVetMemory(log.medicineName, vetMemory.rules) ||
      (log.scannedLabelText
        ? matchVetMemory(log.scannedLabelText, vetMemory.rules)
        : null);

    if (!matchedRule) {
      handleAutoLookupMedicine(log.medicineName);
    }

    const repeatDueObj = new Date(log.timestampISO);
    repeatDueObj.setDate(repeatDueObj.getDate() + log.doseIntervalDays);
    const repeatDueDateISO = repeatDueObj.toISOString();
    const repeatMedicineName = matchedRule?.medicineName ?? log.medicineName;

    const hasShorterFollowUp = Boolean(
      matchedRule?.nextFollowUpMedicine &&
        matchedRule?.nextFollowUpDays &&
        matchedRule.nextFollowUpDays < log.doseIntervalDays
    );

    const nextDueObj = new Date(log.timestampISO);
    nextDueObj.setDate(
      nextDueObj.getDate() +
        (hasShorterFollowUp
          ? matchedRule!.nextFollowUpDays!
          : log.doseIntervalDays)
    );
    const computedDueISO = nextDueObj.toISOString();
    const computedDaysRemaining = Math.max(
      0,
      calculateDaysRemainingFromISO(
        computedDueISO,
        hasShorterFollowUp
          ? matchedRule!.nextFollowUpDays!
          : log.doseIntervalDays
      )
    );
    const nextQueuedMedicine =
      matchedRule?.nextFollowUpMedicine ??
      matchedRule?.medicineName ??
      log.medicineName;

    const targetGoat = appState.goats.find((g) => g.id === goatId);
    const pregnancyCheck = evaluatePregnancyMedicineSafety(
      log.medicineName,
      log.scannedLabelText,
      targetGoat,
      vetMemory.rules
    );

    setAppState((prev) => {
      const nextAck = { ...prev.settings.acknowledgedAlerts };
      delete nextAck[goatId];

      return {
        ...prev,
        settings: {
          ...prev.settings,
          acknowledgedAlerts: nextAck,
        },
        goats: prev.goats.map((g) => {
          if (g.id !== goatId) return g;
          const exists = g.medicineLogs.some((m) => m.id === log.id);
          return {
            ...g,
            nextDoseDays: computedDaysRemaining,
            nextDueDateISO: computedDueISO,
            nextMedicineName: nextQueuedMedicine,
            repeatMedicineName,
            repeatDueDateISO,
            medicineLogs: exists
              ? g.medicineLogs.map((m) => (m.id === log.id ? log : m))
              : [log, ...g.medicineLogs],
          };
        }),
      };
    });

    if (pregnancyCheck.hasContraindication) {
      if (appState.settings.notificationsEnabled) {
        void triggerLocalNotification(
          'Pregnancy Safety Warning',
          pregnancyCheck.warningMessage ??
            `Check ${log.medicineName} safety for ${targetGoat?.rollNo ?? 'pregnant goat'}.`
        );
      }
      setEditingMedicineLog(null);
      showToast(
        `Pregnancy Alert: Review ${pregnancyCheck.medicineLabel} for ${
          targetGoat?.rollNo ?? 'goat'
        }`
      );
      return;
    }

    if (!editingMedicineLog && appState.settings.notificationsEnabled) {
      void triggerLocalNotification(
        'Medicine Logged',
        `Saved ${log.medicineName}. Next: ${nextQueuedMedicine} in ${computedDaysRemaining} days.`
      );
    }
    setEditingMedicineLog(null);
    showToast(
      editingMedicineLog
        ? 'Medicine record updated.'
        : `Saved offline · Next: ${nextQueuedMedicine} (${computedDaysRemaining}d)`
    );
  };

  const handleDeleteMedicineLog = (goatId: string, logId: string) => {
    setAppState((prev) => ({
      ...prev,
      goats: prev.goats.map((g) => {
        if (g.id !== goatId) return g;
        return {
          ...g,
          medicineLogs: g.medicineLogs.filter((m) => m.id !== logId),
        };
      }),
    }));
    showToast('Medicine record deleted.');
  };

  const handleQuickMarkDoseGiven = (goatId: string) => {
    const target = appState.goats.find((g) => g.id === goatId);
    if (!target) return;
    const medToLog =
      target.nextMedicineName ||
      target.medicineLogs[0]?.medicineName ||
      'Routine Dose';
    const matched = matchVetMemory(medToLog, vetMemory.rules);
    const interval =
      matched?.repeatIntervalDays ?? target.medicineLogs[0]?.doseIntervalDays ?? 14;
    handleSaveMedicineLog(goatId, {
      id: `med-${Date.now()}`,
      goatId,
      medicineName: medToLog,
      timestampISO: new Date().toISOString(),
      doseIntervalDays: interval,
    });
  };

  const handleAdjustNextDoseDays = (goatId: string, delta: number) => {
    setAppState((prev) => ({
      ...prev,
      goats: prev.goats.map((g) => {
        if (g.id !== goatId) return g;
        const currentRemaining = calculateDaysRemainingFromISO(
          g.nextDueDateISO,
          g.nextDoseDays
        );
        const nextRemaining = Math.max(0, currentRemaining + delta);
        const baseDate = new Date();
        baseDate.setHours(12, 0, 0, 0);
        baseDate.setDate(baseDate.getDate() + nextRemaining);
        return {
          ...g,
          nextDoseDays: nextRemaining,
          nextDueDateISO: baseDate.toISOString(),
        };
      }),
    }));
  };

  const handleAddNote = (goatId: string, note: HealthNote) => {
    const existingGoat = appState.goats.find((g) => g.id === goatId);
    const simulatedGoat = existingGoat
      ? { ...existingGoat, notes: [...existingGoat.notes, note] }
      : null;

    const pregAlert = simulatedGoat
      ? evaluateGoatLoggedMedicinesPregnancySafety(simulatedGoat, vetMemory.rules)
      : null;
    const symptomAlert = simulatedGoat
      ? evaluateSymptomFollowUp(simulatedGoat)
      : null;

    const shouldSurfaceAlert = Boolean(
      pregAlert?.hasContraindication || symptomAlert?.hasSymptomFollowUp
    );

    setAppState((prev) => {
      const nextAck = { ...prev.settings.acknowledgedAlerts };
      if (shouldSurfaceAlert) {
        delete nextAck[goatId];
      }
      return {
        ...prev,
        settings: {
          ...prev.settings,
          acknowledgedAlerts: nextAck,
        },
        goats: prev.goats.map((g) =>
          g.id === goatId ? { ...g, notes: [...g.notes, note] } : g
        ),
      };
    });

    if (
      existingGoat &&
      !existingGoat.pregnancyStartDateISO &&
      hasPregnancyKeywordInNote(note)
    ) {
      setPregnancyPrompt({ goatId, fromNote: true });
    }

    if (pregAlert?.hasContraindication) {
      showToast(
        `Pregnancy Safety Alert: Review ${pregAlert.medicineLabel} for ${
          existingGoat?.rollNo ?? 'goat'
        }.`
      );
    } else if (symptomAlert?.hasSymptomFollowUp) {
      showToast(
        `24h Health Check scheduled for ${symptomAlert.symptomLabel ?? note.extractedLabel}.`
      );
    } else {
      showToast(`Extracted "${note.extractedLabel}" to Health Chart.`);
    }
  };

  const handleUpdateNote = (goatId: string, updatedNote: HealthNote) => {
    const existingGoat = appState.goats.find((g) => g.id === goatId);
    const simulatedGoat = existingGoat
      ? {
          ...existingGoat,
          notes: existingGoat.notes.map((n) =>
            n.id === updatedNote.id ? updatedNote : n
          ),
        }
      : null;

    const pregAlert = simulatedGoat
      ? evaluateGoatLoggedMedicinesPregnancySafety(simulatedGoat, vetMemory.rules)
      : null;
    const symptomAlert = simulatedGoat
      ? evaluateSymptomFollowUp(simulatedGoat)
      : null;

    const shouldSurfaceAlert = Boolean(
      pregAlert?.hasContraindication || symptomAlert?.hasSymptomFollowUp
    );

    setAppState((prev) => {
      const nextAck = { ...prev.settings.acknowledgedAlerts };
      if (shouldSurfaceAlert) {
        delete nextAck[goatId];
      }
      return {
        ...prev,
        settings: {
          ...prev.settings,
          acknowledgedAlerts: nextAck,
        },
        goats: prev.goats.map((g) =>
          g.id === goatId
            ? {
                ...g,
                notes: g.notes.map((n) =>
                  n.id === updatedNote.id ? updatedNote : n
                ),
              }
            : g
        ),
      };
    });

    if (
      existingGoat &&
      !existingGoat.pregnancyStartDateISO &&
      hasPregnancyKeywordInNote(updatedNote)
    ) {
      setPregnancyPrompt({ goatId, fromNote: true });
    }

    if (pregAlert?.hasContraindication) {
      showToast(
        `Pregnancy Safety Alert: Review ${pregAlert.medicineLabel} for ${
          existingGoat?.rollNo ?? 'goat'
        }.`
      );
    } else if (symptomAlert?.hasSymptomFollowUp) {
      showToast(
        `24h Health Check scheduled for ${
          symptomAlert.symptomLabel ?? updatedNote.extractedLabel
        }.`
      );
    } else {
      showToast(`Updated note & synced "${updatedNote.extractedLabel}" to Chart.`);
    }
  };

  const handleDeleteNote = (goatId: string, noteId: string) => {
    setAppState((prev) => ({
      ...prev,
      goats: prev.goats.map((g) =>
        g.id === goatId
          ? { ...g, notes: g.notes.filter((n) => n.id !== noteId) }
          : g
      ),
    }));
    showToast('Observation note deleted.');
  };

  const handleAddLedgerEntry = (entry: LedgerEntry) => {
    setAppState((prev) => ({
      ...prev,
      ledgerEntries: [entry, ...(prev.ledgerEntries ?? [])],
    }));
    showToast(
      entry.type === 'income'
        ? `Income ₹${entry.amount} saved.`
        : `Expense ₹${entry.amount} saved.`
    );
  };

  const handleDeleteLedgerEntry = (entryId: string) => {
    setAppState((prev) => ({
      ...prev,
      ledgerEntries: (prev.ledgerEntries ?? []).filter(
        (e) => e.id !== entryId
      ),
    }));
    showToast('Ledger entry deleted.');
  };

  const handleDownloadChartOnlyPdf = async (
    chartCanvases: Record<string, HTMLCanvasElement | null>
  ) => {
    setIsExportingPdf(true);
    try {
      await generateChartOnlyHerdPdf(
        appState.goats,
        chartCanvases,
        activeTheme.isLight
      );
      showToast('Chart PDF Report downloaded.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadGoatPdf = async (
    goat: GoatProfile,
    chartCanvas: HTMLCanvasElement | null
  ) => {
    setIsExportingPdf(true);
    try {
      await generateGoatPdfReport(goat, chartCanvas, activeTheme.isLight);
      showToast(`${goat.rollNo} Medical Dossier PDF downloaded.`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      data-lens={activeTheme.useDarkLens ? 'dark' : 'light'}
      className={`relative min-h-screen w-full overflow-x-hidden transition-colors duration-200 ${
        activeTheme.isLight
          ? 'theme-light text-[#111827]'
          : activeTheme.isScenic
            ? 'theme-scenic text-white'
            : 'text-white'
      }`}
      style={{ backgroundColor: activeTheme.bgColor }}
    >
      {/* Subtle Adaptive Atmospheric Depth Backdrop & Soft Refraction Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transition-opacity duration-300"
        style={{
          background: activeTheme.glowGradient,
        }}
      />
      {activeTheme.isScenic && !activeTheme.isLight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          {/* Warm alpine granite highlight & cool sky horizon glow */}
          <div className="absolute -top-20 left-[8%] h-96 w-96 rounded-full bg-[#7c92a6]/25 blur-[110px]" />
          <div className="absolute top-[18%] right-[4%] h-80 w-80 rounded-full bg-[#8b7a68]/20 blur-[120px]" />
          <div className="absolute bottom-[10%] left-[22%] h-72 w-72 rounded-full bg-[#364b42]/24 blur-[110px]" />

          {/* Soft distant mountain ridges & misty horizon depth */}
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full opacity-55"
          >
            <defs>
              <linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5e748a" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#263340" stopOpacity="0.88" />
              </linearGradient>
              <linearGradient id="ridgeMid" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6c655c" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#1e2a29" stopOpacity="0.92" />
              </linearGradient>
              <linearGradient id="ridgeFore" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#27342c" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#121a21" stopOpacity="0.96" />
              </linearGradient>
            </defs>
            <path
              d="M0,330 L210,180 L430,295 L690,145 L970,275 L1220,165 L1440,260 L1440,900 L0,900 Z"
              fill="url(#ridgeFar)"
            />
            <path
              d="M0,450 L180,360 L440,460 L720,340 L1020,440 L1270,350 L1440,415 L1440,900 L0,900 Z"
              fill="url(#ridgeMid)"
            />
            <path
              d="M0,620 Q320,560 660,645 T1440,590 L1440,900 L0,900 Z"
              fill="url(#ridgeFore)"
            />
          </svg>
        </div>
      )}
      {!activeTheme.isScenic && !activeTheme.isLight && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-24 left-[12%] h-80 w-80 rounded-full bg-[#3b82f6]/14 blur-[110px]" />
          <div className="absolute top-[38%] -right-24 h-72 w-72 rounded-full bg-[#38bdf8]/10 blur-[120px]" />
        </div>
      )}

      <OfflineIndicator />

      <main className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-3 pb-28 sm:px-6">
        {activeTab === 'home' ? (
          <DashboardView
            goats={appState.goats}
            vetRules={vetMemory.rules}
            weatherAlert={weatherAlert}
            acknowledgedAlerts={appState.settings.acknowledgedAlerts}
            hasPendingAlerts={hasPendingAlerts}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onOpenAddGoat={() => setIsAddGoatOpen(true)}
            onEditGoat={(goat) => setEditingGoat(goat)}
            onDeleteGoat={handleDeleteGoat}
            onOpenPregnancyTracker={(goat) =>
              setPregnancyPrompt({ goatId: goat.id, fromNote: false })
            }
            onOpenAddMedicineForGoat={(goatId) => {
              setEditingMedicineLog(null);
              setAddMedicineGoatId(goatId);
              setIsAddMedicineModalOpen(true);
            }}
            onEditMedicineLog={(log) => {
              setAddMedicineGoatId(log.goatId);
              setEditingMedicineLog(log);
              setIsAddMedicineModalOpen(true);
            }}
            onDeleteMedicineLog={handleDeleteMedicineLog}
            onOpenNotesForGoat={(goat) => setNotesGoatId(goat.id)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenBackupLock={() => setIsBackupOpen(true)}
          />
        ) : activeTab === 'schedule' ? (
          <ScheduleView
            goats={appState.goats}
            vetRules={vetMemory.rules}
            notificationsEnabled={appState.settings.notificationsEnabled}
            onOpenAddGoat={() => setIsAddGoatOpen(true)}
            onQuickMarkDoseGiven={handleQuickMarkDoseGiven}
            onAdjustNextDoseDays={handleAdjustNextDoseDays}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
          />
        ) : activeTab === 'medicine' ? (
          <MedicineLogbookView
            goats={appState.goats}
            ledgerEntries={appState.ledgerEntries ?? []}
            onOpenAddGoat={() => setIsAddGoatOpen(true)}
            onOpenAddMedicine={() => {
              setEditingMedicineLog(null);
              setAddMedicineGoatId(appState.goats[0]?.id ?? null);
              setIsAddMedicineModalOpen(true);
            }}
            onDeleteMedicineLog={handleDeleteMedicineLog}
            onAddLedgerEntry={handleAddLedgerEntry}
            onDeleteLedgerEntry={handleDeleteLedgerEntry}
          />
        ) : (
          <AllGoatsChartView
            goats={appState.goats}
            vetRules={vetMemory.rules}
            isExportingPdf={isExportingPdf}
            isLightTheme={activeTheme.isLight}
            onOpenAddGoat={() => setIsAddGoatOpen(true)}
            onOpenLogWeight={(goat) => setWeightModalGoatId(goat.id)}
            onDeleteWeightLog={handleDeleteWeightLog}
            onDownloadChartPdf={handleDownloadChartOnlyPdf}
            onDownloadGoatPdf={handleDownloadGoatPdf}
          />
        )}
      </main>

      {toastMsg && (
        <div
          role="status"
          className="ios-pill fixed bottom-24 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-medium text-white whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}

      {/* iOS 26 Liquid Glass Floating Stadium Capsule Bottom Dock */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md pb-safe"
      >
        <div className="ios-dock-capsule grid grid-cols-4 items-center gap-1 rounded-full p-1.5">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'schedule', label: 'Schedule', icon: Calendar },
              { id: 'medicine', label: 'Medicine', icon: Pill },
              { id: 'chart', label: 'Chart', icon: LineChart },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 transition duration-200 active:scale-[0.97] ${
                  isActive
                    ? 'ios-dock-active text-white'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-[21px] w-[21px] stroke-[2] ${
                    isActive ? 'text-white' : 'text-white/80'
                  }`}
                />
                <span
                  className={`text-[11px] tracking-[-0.015em] leading-tight ${
                    isActive ? 'font-medium text-white' : 'font-normal text-white/80'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {isAddGoatOpen && (
        <GoatFormModal
          mode="add"
          existingGoats={appState.goats}
          suggestedRollNo={suggestedNextRollNo}
          onClose={() => setIsAddGoatOpen(false)}
          onSave={handleSaveGoat}
        />
      )}

      {editingGoat && (
        <GoatFormModal
          mode="edit"
          initialGoat={editingGoat}
          existingGoats={appState.goats}
          suggestedRollNo={editingGoat.rollNo}
          onClose={() => setEditingGoat(null)}
          onSave={handleSaveGoat}
          onDelete={handleDeleteGoat}
        />
      )}

      {isAddMedicineModalOpen && appState.goats.length > 0 && (
        <AddMedicineModal
          goats={appState.goats}
          vetRules={vetMemory.rules}
          initialGoatId={addMedicineGoatId ?? undefined}
          initialLog={editingMedicineLog ?? undefined}
          onAutoLookupMedicine={handleAutoLookupMedicine}
          onClose={() => {
            setIsAddMedicineModalOpen(false);
            setEditingMedicineLog(null);
          }}
          onSave={handleSaveMedicineLog}
        />
      )}

      {activeWeightGoat && (
        <LogWeightModal
          goat={activeWeightGoat}
          onClose={() => setWeightModalGoatId(null)}
          onSave={handleSaveWeightLog}
        />
      )}

      {activePregnancyGoat && (
        <PregnancyDatePromptModal
          goat={activePregnancyGoat}
          triggeredFromNote={pregnancyPrompt?.fromNote}
          onClose={() => setPregnancyPrompt(null)}
          onSaveBreedingDate={handleSaveBreedingDate}
        />
      )}

      {activeNotesGoat && (
        <GoatNotesScreen
          goat={activeNotesGoat}
          isLightTheme={activeTheme.isLight}
          themeBgColor={activeTheme.bgColor}
          onClose={() => setNotesGoatId(null)}
          onAddNote={handleAddNote}
          onUpdateNote={handleUpdateNote}
          onDeleteNote={handleDeleteNote}
        />
      )}

      {isBackupOpen && (
        <BackupLockModal
          state={appState}
          themePref={themePref}
          vetMemory={vetMemory}
          onUpdateTheme={(nextPref) => setThemePref(nextPref)}
          onUpdateVetMemory={(nextMem) => setVetMemory(nextMem)}
          onToggleNotifications={(enabled) =>
            setAppState((prev) => ({
              ...prev,
              settings: { ...prev.settings, notificationsEnabled: enabled },
            }))
          }
          onClose={() => setIsBackupOpen(false)}
          onImportState={(imported) => setAppState(imported)}
          onUpdatePin={(newPin) =>
            setAppState((prev) => ({
              ...prev,
              settings: { ...prev.settings, adminPin: newPin },
            }))
          }
          onMarkBackupExported={() =>
            setAppState((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                lastBackupISO: new Date().toISOString(),
              },
            }))
          }
          onClearAllData={() => {
            setAppState({
              ...EMPTY_APP_STATE,
              settings: {
                ...EMPTY_APP_STATE.settings,
                adminPin: appState.settings.adminPin,
              },
            });
            showToast('All herd data cleared.');
          }}
        />
      )}

      {isNotificationsOpen && (
        <NotificationsModal
          goats={appState.goats}
          vetRules={vetMemory.rules}
          weatherAlert={weatherAlert}
          notificationsEnabled={appState.settings.notificationsEnabled}
          onToggleNotifications={(enabled) =>
            setAppState((prev) => ({
              ...prev,
              settings: { ...prev.settings, notificationsEnabled: enabled },
            }))
          }
          onClose={() => setIsNotificationsOpen(false)}
          onSelectGoat={() => setActiveTab('home')}
        />
      )}
    </div>
  );
}
