import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Bell,
  Calendar,
  Camera,
  Check,
  CloudRain,
  Database,
  Download,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  GoatProfile,
  HerdAppState,
  MedicineLog,
  VetMedicineCategory,
  VetMemoryRule,
  VetMemoryState,
  WeightLog,
} from '../types';
import { calculateDaysRemainingFromISO } from '../utils/activityScanner';
import { compressImageFile } from '../utils/imageCompress';
import { scanMedicinePhotoOcr } from '../utils/medicineOcr';
import {
  enableAndTestBackgroundNotification,
  getBrowserNotificationPermission,
  triggerLocalNotification,
} from '../utils/notifications';
import { formatDateBulletTime } from '../utils/noteParser';
import { getStorageUsageKB, validateBackupJson } from '../utils/storage';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PRESETS,
  isLightHexColor,
  resolveActiveTheme,
  type StoredThemePreference,
} from '../utils/theme';
import {
  computeExpectedKiddingDateISO,
  evaluatePregnancyMedicineSafety,
  evaluateSymptomFollowUp,
  getPregnancyTrackerStatus,
} from '../utils/unifiedIntelligence';
import {
  DEFAULT_VET_MEMORY_RULES,
  matchVetMemory,
  syncVetMemoryOnline,
} from '../utils/vetMemory';
import type { WeatherHealthAlert } from '../utils/weatherAlerts';
import { PWAInstallButton } from './PWABanners';

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

interface GoatFormModalProps {
  mode: 'add' | 'edit';
  initialGoat?: GoatProfile;
  existingGoats?: GoatProfile[];
  suggestedRollNo: string;
  onClose: () => void;
  onSave: (goat: GoatProfile) => void;
  onDelete?: (goatId: string) => void;
}

export const GoatFormModal: React.FC<GoatFormModalProps> = ({
  mode,
  initialGoat,
  existingGoats = [],
  suggestedRollNo,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState(initialGoat?.name ?? '');
  const [avatarUrl, setAvatarUrl] = useState(initialGoat?.avatarUrl ?? '');
  const [motherGoatId, setMotherGoatId] = useState(
    initialGoat?.motherGoatId ?? ''
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const availableMothers = existingGoats.filter(
    (g) => g.id !== initialGoat?.id
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 480, 0.75);
    setAvatarUrl(compressed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const goat: GoatProfile = initialGoat
      ? {
          ...initialGoat,
          name: trimmedName,
          avatarUrl,
          motherGoatId: motherGoatId || undefined,
        }
      : {
          id: `goat-${Date.now()}`,
          rollNo: suggestedRollNo,
          name: trimmedName,
          gender: motherGoatId ? 'Kid' : 'Female Goat',
          ageLabel: '',
          statusTag: 'Healthy',
          accentColor: 'blue',
          avatarUrl,
          motherGoatId: motherGoatId || undefined,
          nextDoseDays: 14,
          baseHealthScore: 95,
          medicineLogs: [],
          weightLogs: [],
          notes: [],
        };

    onSave(goat);
  };

  return (
    <div
      className="ios-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ios-glass w-full max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/15">
          <h3 className="ios-title text-base font-semibold text-white">
            {mode === 'add' ? 'Register New Goat' : 'Edit Goat Profile'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Field 1: Goat Photo Upload with Circular Preview + Camera / Gallery Pills */}
          <div className="flex flex-col items-center gap-3">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <div className="relative">
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="group relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition hover:border-[#0A84FF] active:scale-95"
                aria-label="Choose goat photo from gallery"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Goat preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-[#8E8E93] group-hover:text-white">
                    <ImageIcon className="h-7 w-7 text-[#0A84FF]" />
                    <span className="text-[11px] font-medium">Goat Photo</span>
                  </div>
                )}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  aria-label="Remove goat photo"
                  className="absolute right-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white hover:bg-black"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid w-full max-w-[260px] grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="ios-pill flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white"
              >
                <Camera className="h-3.5 w-3.5 stroke-[2] text-[#0A84FF]" />
                <span>Camera</span>
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="ios-pill flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white"
              >
                <ImageIcon className="h-3.5 w-3.5 stroke-[2] text-[#30D158]" />
                <span>Gallery</span>
              </button>
            </div>
          </div>

          {/* Field 2: Goat Name */}
          <div>
            <label
              htmlFor="goat-name-input"
              className="block text-xs font-normal text-[#8E8E93] mb-1.5"
            >
              Goat Name
            </label>
            <input
              id="goat-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Daisy"
              className="w-full min-h-[48px] rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-3 text-sm font-normal text-white placeholder:text-[#8E8E93]/65 focus:border-white/45 focus:outline-none"
            />
          </div>

          {/* Field 3 (Optional): Mother Goat Link */}
          {availableMothers.length > 0 && (
            <div>
              <label
                htmlFor="mother-goat-select"
                className="block text-xs font-normal text-[#8E8E93] mb-1.5"
              >
                Mother Goat (Optional)
              </label>
              <select
                id="mother-goat-select"
                value={motherGoatId}
                onChange={(e) => setMotherGoatId(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-white/20 bg-[#1C1C1E] px-3.5 py-2.5 text-sm font-normal text-white focus:border-white/45 focus:outline-none"
              >
                <option value="">None (Adult / Independent Goat)</option>
                {availableMothers.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.rollNo} — {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            className="ios-blue-btn w-full min-h-[48px] rounded-full py-3 text-sm font-medium"
          >
            {mode === 'add' ? 'Add Goat' : 'Save Changes'}
          </button>

          {mode === 'edit' && initialGoat && onDelete && (
            <div className="pt-2 border-t border-white/10">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-red-500/30 bg-red-500/12 text-xs font-medium text-[#FF453A] hover:bg-red-500/20"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Goat Profile</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(initialGoat.id)}
                    className="flex-1 min-h-[44px] rounded-full bg-[#FF453A] text-xs font-semibold text-white"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 min-h-[44px] rounded-full bg-white/10 text-xs font-medium text-white"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

interface AddMedicineModalProps {
  goats: GoatProfile[];
  vetRules: VetMemoryRule[];
  initialGoatId?: string;
  initialLog?: MedicineLog;
  onAutoLookupMedicine?: (medicineName: string) => void;
  onClose: () => void;
  onSave: (goatId: string, log: MedicineLog) => void;
}

export const AddMedicineModal: React.FC<AddMedicineModalProps> = ({
  goats,
  vetRules,
  initialGoatId,
  initialLog,
  onAutoLookupMedicine,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialLog);
  const [selectedGoatId, setSelectedGoatId] = useState(
    initialLog?.goatId ?? initialGoatId ?? goats[0]?.id ?? ''
  );
  const [medicineName, setMedicineName] = useState(initialLog?.medicineName ?? '');
  const [useMemoryAuto, setUseMemoryAuto] = useState(!initialLog);
  const [doseIntervalInput, setDoseIntervalInput] = useState<string>(
    initialLog ? String(initialLog.doseIntervalDays) : '14'
  );
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(
    initialLog?.photoDataUrl
  );
  const [ocrSourceImage, setOcrSourceImage] = useState<string | undefined>(
    initialLog?.photoDataUrl
  );
  const [scannedLabelText, setScannedLabelText] = useState<string>(
    initialLog?.scannedLabelText ?? ''
  );
  const [isScanningOcr, setIsScanningOcr] = useState(false);
  const [ocrStatusText, setOcrStatusText] = useState<string | null>(null);
  const [ocrSuggestion, setOcrSuggestion] = useState<string | null>(null);

  const [isAutoTime, setIsAutoTime] = useState(!initialLog);
  const [customDateTime, setCustomDateTime] = useState(() =>
    toLocalDateTimeInputValue(
      initialLog ? new Date(initialLog.timestampISO) : new Date()
    )
  );
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const scanRunIdRef = useRef(0);
  const isManualNameRef = useRef(Boolean(initialLog?.medicineName?.trim()));

  const selectedGoat = useMemo(
    () => goats.find((g) => g.id === selectedGoatId) ?? goats[0],
    [goats, selectedGoatId]
  );

  const knownMedicineNames = useMemo(() => {
    const names = new Set<string>();
    for (const g of goats) {
      for (const m of g.medicineLogs) {
        if (m.medicineName.trim()) names.add(m.medicineName.trim());
      }
    }
    return Array.from(names);
  }, [goats]);

  const matchedRule =
    matchVetMemory(medicineName, vetRules) ||
    (scannedLabelText ? matchVetMemory(scannedLabelText, vetRules) : null);

  const pregnancyCheck = evaluatePregnancyMedicineSafety(
    medicineName,
    scannedLabelText,
    selectedGoat,
    vetRules
  );

  // Automatic background lookup when typing an unknown medicine name online
  useEffect(() => {
    const trimmed = medicineName.trim();
    if (!onAutoLookupMedicine || trimmed.length < 4 || matchedRule) return;
    if (!/[A-Za-z]{4,}/.test(trimmed)) return;
    const timer = setTimeout(() => {
      onAutoLookupMedicine(trimmed);
    }, 850);
    return () => clearTimeout(timer);
  }, [medicineName, matchedRule, onAutoLookupMedicine]);

  // Keep interval auto-filled if a newly synced rule resolves while Auto is enabled
  useEffect(() => {
    if (useMemoryAuto && matchedRule) {
      setDoseIntervalInput(String(matchedRule.repeatIntervalDays));
    }
  }, [useMemoryAuto, matchedRule]);

  const handleMedicineNameChange = (val: string, isFromOcr = false) => {
    isManualNameRef.current = !isFromOcr && Boolean(val.trim());
    setMedicineName(val);
    if (useMemoryAuto) {
      const rule = matchVetMemory(val, vetRules);
      if (rule) {
        setDoseIntervalInput(String(rule.repeatIntervalDays));
      }
    }
  };

  const handleToggleMemoryAuto = () => {
    const next = !useMemoryAuto;
    setUseMemoryAuto(next);
    if (next && matchedRule) {
      setDoseIntervalInput(String(matchedRule.repeatIntervalDays));
    }
  };

  const runOcrScan = async (imageForOcr: string) => {
    const runId = ++scanRunIdRef.current;
    setScannedLabelText('');
    setOcrSuggestion(null);
    setIsScanningOcr(true);
    setOcrStatusText('Enhancing bottle label contrast...');

    const ocrResult = await scanMedicinePhotoOcr(
      imageForOcr,
      vetRules,
      knownMedicineNames,
      (_pct, label) => {
        if (scanRunIdRef.current === runId) {
          setOcrStatusText(label);
        }
      }
    );

    if (scanRunIdRef.current !== runId) return;
    setIsScanningOcr(false);

    if (ocrResult.rawText) {
      setScannedLabelText(ocrResult.rawText);
    }

    if (ocrResult.detectedMedicineName) {
      const shouldAutoFill =
        !medicineName.trim() || !isManualNameRef.current;

      if (shouldAutoFill) {
        handleMedicineNameChange(ocrResult.detectedMedicineName, true);
        if (useMemoryAuto && ocrResult.matchedRule) {
          setDoseIntervalInput(String(ocrResult.matchedRule.repeatIntervalDays));
        }
        setOcrStatusText(
          `Detected: ${ocrResult.detectedMedicineName}${
            ocrResult.matchedRule
              ? ` · Repeat ${ocrResult.matchedRule.repeatIntervalDays}d`
              : ''
          }`
        );
      } else {
        setOcrSuggestion(ocrResult.detectedMedicineName);
        setOcrStatusText(`Detected: ${ocrResult.detectedMedicineName}`);
      }

      if (!ocrResult.matchedRule && onAutoLookupMedicine) {
        onAutoLookupMedicine(ocrResult.detectedMedicineName);
      }
    } else if (ocrResult.offlineUnavailable) {
      setOcrStatusText('Photo attached (OCR unavailable offline before first load).');
    } else {
      setOcrStatusText(
        'Could not detect medicine name clearly — enter manually or tap Re-Scan.'
      );
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (!file) return;

    const runId = ++scanRunIdRef.current;
    if (!isManualNameRef.current) {
      setMedicineName('');
    }
    setScannedLabelText('');
    setOcrSuggestion(null);
    setIsScanningOcr(true);
    setOcrStatusText('Preparing bottle photo for scan...');

    try {
      const [storageThumb, highResOcrImage] = await Promise.all([
        compressImageFile(file, 960, 0.82),
        compressImageFile(file, 1400, 0.92),
      ]);

      if (scanRunIdRef.current !== runId) return;
      setPhotoPreview(storageThumb);
      setOcrSourceImage(highResOcrImage);
      await runOcrScan(highResOcrImage);
    } catch {
      if (scanRunIdRef.current !== runId) return;
      setIsScanningOcr(false);
      setOcrStatusText('Could not process selected photo. Try another image.');
    }
  };

  const handleRescanClick = () => {
    const targetImage = ocrSourceImage || photoPreview;
    if (!targetImage || isScanningOcr) return;
    void runOcrScan(targetImage);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedGoatId || goats[0]?.id;
    if (!targetId || !medicineName.trim()) return;

    const cleanInterval = doseIntervalInput.trim();
    const parsedInterval =
      cleanInterval === ''
        ? matchedRule?.repeatIntervalDays ?? 14
        : Math.max(0, parseInt(cleanInterval, 10) || 0);

    const timestampISO = isAutoTime
      ? new Date().toISOString()
      : new Date(customDateTime).toISOString();

    onSave(targetId, {
      id: initialLog?.id ?? `med-${Date.now()}`,
      goatId: targetId,
      medicineName: medicineName.trim(),
      timestampISO,
      photoDataUrl: photoPreview,
      scannedLabelText: scannedLabelText.trim() || undefined,
      doseIntervalDays: parsedInterval,
    });
    onClose();
  };

  return (
    <div
      className="ios-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ios-glass w-full max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/15">
          <h3 className="ios-title text-base font-semibold text-white">
            {isEditing ? 'Edit Medicine Record' : 'Add Medicine Record'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close medicine modal"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {!isEditing && goats.length > 1 && (
            <div>
              <label className="block text-xs font-normal text-[#8E8E93] mb-1">
                Goat
              </label>
              <select
                value={selectedGoatId}
                onChange={(e) => setSelectedGoatId(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-white/20 bg-[#1C1C1E] px-3.5 py-2.5 text-sm font-normal text-white focus:border-white/45 focus:outline-none"
              >
                {goats.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.rollNo} — {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-normal text-[#8E8E93]">
              Medicine Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={medicineName}
              onChange={(e) => handleMedicineNameChange(e.target.value)}
              placeholder="e.g., Albendazole (Dewormer)"
              className="w-full min-h-[44px] rounded-2xl border border-white/20 bg-white/[0.06] px-3.5 py-2.5 text-sm font-normal text-white placeholder:text-[#8E8E93]/60 focus:border-white/45 focus:outline-none"
            />

            {pregnancyCheck.hasContraindication && pregnancyCheck.warningMessage && (
              <div
                role="alert"
                className="rounded-2xl border border-[#FF453A]/50 bg-[#FF453A]/15 px-3 py-2.5 flex items-start gap-2"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF453A] mt-0.5" />
                <p className="text-[11.5px] font-medium text-white leading-snug">
                  {pregnancyCheck.warningMessage}
                </p>
              </div>
            )}

            {matchedRule && (
              <div className="rounded-2xl border border-[#30D158]/35 bg-[#30D158]/10 px-3 py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#30D158]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Matched in Memory: Repeat in {matchedRule.repeatIntervalDays} days
                    </span>
                  </span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#D1D1D6]">
                    {matchedRule.source}
                  </span>
                </div>
                <p className="text-[11px] text-[#D1D1D6] leading-snug">
                  {matchedRule.dosageFrequency} · {matchedRule.pregnancySafety}
                </p>
                {matchedRule.nextFollowUpMedicine && (
                  <p className="text-[11px] font-medium text-[#0A84FF]">
                    Next queued medicine: {matchedRule.nextFollowUpMedicine}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Medicine Photo Preview + Camera / Gallery / Re-Scan Pills + Live OCR Status */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-[#8E8E93]">
              Medicine Photo (Auto OCR Label Scan)
            </label>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />

            <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-white/15 bg-white/[0.04] p-3.5">
              <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-white/20 bg-white/[0.04]">
                {photoPreview ? (
                  <>
                    <img
                      src={photoPreview}
                      alt="Medicine preview"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        scanRunIdRef.current += 1;
                        setPhotoPreview(undefined);
                        setOcrSourceImage(undefined);
                        setScannedLabelText('');
                        setIsScanningOcr(false);
                        setOcrStatusText(null);
                        setOcrSuggestion(null);
                      }}
                      aria-label="Remove photo"
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#8E8E93] hover:text-white"
                    aria-label="Choose medicine photo from gallery"
                  >
                    <ImageIcon className="h-6 w-6 text-[#0A84FF]" />
                    <span className="text-[10px] font-medium">Medicine Photo</span>
                  </button>
                )}
              </div>

              {(isScanningOcr || ocrStatusText) && (
                <div className="w-full rounded-xl border border-white/20 bg-white/[0.06] px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {isScanningOcr ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#0A84FF]" />
                    ) : (
                      <ScanLine className="h-3.5 w-3.5 shrink-0 text-[#30D158]" />
                    )}
                    <span className="truncate text-[11px] font-medium text-white">
                      {ocrStatusText}
                    </span>
                  </div>
                  {ocrSuggestion && (
                    <button
                      type="button"
                      onClick={() => {
                        handleMedicineNameChange(ocrSuggestion, true);
                        setOcrSuggestion(null);
                      }}
                      className="ios-blue-btn shrink-0 rounded-full px-3 py-1 text-[10px] font-semibold"
                    >
                      Apply
                    </button>
                  )}
                </div>
              )}

              <div className="grid w-full grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="ios-pill flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-white whitespace-nowrap"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0 stroke-[2] text-[#0A84FF]" />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="ios-pill flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-white whitespace-nowrap"
                >
                  <ImageIcon className="h-3.5 w-3.5 shrink-0 stroke-[2] text-[#30D158]" />
                  <span>Gallery</span>
                </button>
                <button
                  type="button"
                  disabled={!photoPreview || isScanningOcr}
                  onClick={handleRescanClick}
                  className="ios-pill flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-white whitespace-nowrap disabled:opacity-40"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 shrink-0 stroke-[2] text-[#0A84FF] ${
                      isScanningOcr ? 'animate-spin' : ''
                    }`}
                  />
                  <span>Re-Scan</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isAutoTime) {
                  setIsAutoTime(true);
                } else {
                  setCustomDateTime(toLocalDateTimeInputValue(new Date()));
                  setIsAutoTime(false);
                }
              }}
              className="ios-pill flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-white"
            >
              {isAutoTime ? (
                <>
                  <Calendar className="h-3.5 w-3.5 text-[#30D158]" />
                  <span>Auto Date/Time (Tap to Edit)</span>
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5 text-[#0A84FF]" />
                  <span>Manual Date/Time (Tap for Auto)</span>
                </>
              )}
            </button>
          </div>

          {!isAutoTime && (
            <input
              type="datetime-local"
              value={customDateTime}
              onChange={(e) => setCustomDateTime(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-white/[0.06] px-3.5 py-2 text-sm text-white tabular-nums focus:outline-none"
            />
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-normal text-[#8E8E93]">
                Next Dose Cycle (Days)
              </label>
              <button
                type="button"
                onClick={handleToggleMemoryAuto}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition min-h-[30px] ${
                  useMemoryAuto
                    ? 'ios-dock-active text-[#30D158]'
                    : 'ios-pill text-[#8E8E93]'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Auto (From Memory)</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={doseIntervalInput}
                onChange={(e) => {
                  setUseMemoryAuto(false);
                  setDoseIntervalInput(e.target.value.replace(/[^0-9]/g, ''));
                }}
                placeholder="14"
                className="w-20 min-h-[44px] rounded-2xl border border-white/20 bg-white/[0.06] px-3 py-2 text-sm text-white tabular-nums focus:border-white/45 focus:outline-none"
              />
              <div className="flex flex-1 gap-1.5">
                {['7', '14', '30', '90'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setUseMemoryAuto(false);
                      setDoseIntervalInput(d);
                    }}
                    className={`flex-1 rounded-full py-2 text-xs font-medium transition min-h-[44px] tabular-nums ${
                      doseIntervalInput === d
                        ? 'ios-blue-btn'
                        : 'ios-pill text-[#8E8E93]'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="ios-emerald-btn w-full min-h-[48px] rounded-full py-3 text-sm font-medium"
          >
            Save Medicine Record
          </button>
        </form>
      </div>
    </div>
  );
};

interface BackupLockModalProps {
  state: HerdAppState;
  themePref: StoredThemePreference;
  vetMemory: VetMemoryState;
  onUpdateTheme: (pref: StoredThemePreference) => void;
  onUpdateVetMemory: (next: VetMemoryState) => void;
  onToggleNotifications: (enabled: boolean) => void;
  onClose: () => void;
  onImportState: (newState: HerdAppState) => void;
  onUpdatePin: (newPin: string) => void;
  onMarkBackupExported: () => void;
  onClearAllData: () => void;
}

const PIN_KEYPAD_ROWS: Array<Array<{ digit: string; letters: string }>> = [
  [
    { digit: '1', letters: '' },
    { digit: '2', letters: 'ABC' },
    { digit: '3', letters: 'DEF' },
  ],
  [
    { digit: '4', letters: 'GHI' },
    { digit: '5', letters: 'JKL' },
    { digit: '6', letters: 'MNO' },
  ],
  [
    { digit: '7', letters: 'PQRS' },
    { digit: '8', letters: 'TUV' },
    { digit: '9', letters: 'WXYZ' },
  ],
];

export const BackupLockModal: React.FC<BackupLockModalProps> = ({
  state,
  themePref,
  vetMemory,
  onUpdateTheme,
  onUpdateVetMemory,
  onToggleNotifications,
  onClose,
  onImportState,
  onUpdatePin,
  onMarkBackupExported,
  onClearAllData,
}) => {
  const [activeSection, setActiveSection] = useState<'lock' | 'themes' | 'memory'>(
    'lock'
  );
  const [pinInput, setPinInput] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [isTestingBgNotif, setIsTestingBgNotif] = useState(false);
  const [bgNotifMsg, setBgNotifMsg] = useState<string | null>(null);

  // Veterinary Memory panel state
  const [memorySearch, setMemorySearch] = useState('');
  const [isSyncingMemory, setIsSyncingMemory] = useState(false);
  const [memorySyncMsg, setMemorySyncMsg] = useState<string | null>(null);
  const [showAddRuleForm, setShowAddRuleForm] = useState(false);
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleCategory, setNewRuleCategory] =
    useState<VetMedicineCategory>('dewormer');
  const [newRuleDaysInput, setNewRuleDaysInput] = useState('90');
  const [newRuleDosage, setNewRuleDosage] = useState('');
  const [newRuleSafety, setNewRuleSafety] = useState('');
  const [newRuleFollowUp, setNewRuleFollowUp] = useState('');

  const importRef = useRef<HTMLInputElement | null>(null);
  const pinResetTimerRef = useRef<number | null>(null);
  const storageKB = getStorageUsageKB();
  const activeTheme = resolveActiveTheme(themePref);
  const targetPinLength = Math.max(4, state.settings.adminPin.length);

  useEffect(() => {
    return () => {
      if (pinResetTimerRef.current !== null) {
        window.clearTimeout(pinResetTimerRef.current);
      }
    };
  }, []);

  const filteredMemoryRules = vetMemory.rules.filter((rule) => {
    const q = memorySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      rule.medicineName.toLowerCase().includes(q) ||
      rule.category.toLowerCase().includes(q) ||
      rule.aliases.some((a) => a.toLowerCase().includes(q)) ||
      rule.source.toLowerCase().includes(q)
    );
  });

  const handleSyncMemory = async () => {
    setIsSyncingMemory(true);
    setMemorySyncMsg(null);
    const res = await syncVetMemoryOnline(vetMemory, memorySearch);
    onUpdateVetMemory(res.nextState);
    setMemorySyncMsg(res.message);
    setIsSyncingMemory(false);
  };

  const handleAddCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = newRuleName.trim();
    if (!cleanedName) return;
    const daysParsed = Math.max(
      1,
      parseInt(newRuleDaysInput.trim() || '30', 10) || 30
    );
    const created: VetMemoryRule = {
      id: `vet-custom-${Date.now()}`,
      medicineName: cleanedName,
      aliases: [cleanedName.toLowerCase()],
      category: newRuleCategory,
      repeatIntervalDays: daysParsed,
      dosageFrequency: newRuleDosage.trim() || 'Follow veterinary prescription',
      pregnancySafety:
        newRuleSafety.trim() || 'Confirm pregnancy safety with local veterinarian',
      nextFollowUpMedicine: newRuleFollowUp.trim() || undefined,
      source: 'Custom Farm Memory',
    };
    onUpdateVetMemory({
      ...vetMemory,
      rules: [created, ...vetMemory.rules],
    });
    setNewRuleName('');
    setNewRuleDaysInput('90');
    setNewRuleDosage('');
    setNewRuleSafety('');
    setNewRuleFollowUp('');
    setShowAddRuleForm(false);
    setMemorySyncMsg(`Saved "${created.medicineName}" (${daysParsed}d cycle) to offline memory.`);
  };

  const handleDeleteMemoryRule = (ruleId: string) => {
    onUpdateVetMemory({
      ...vetMemory,
      rules: vetMemory.rules.filter((r) => r.id !== ruleId),
    });
  };

  const handleResetDefaultMemory = () => {
    onUpdateVetMemory({
      ...vetMemory,
      rules: DEFAULT_VET_MEMORY_RULES,
    });
    setMemorySyncMsg('Restored verified ICAR / TANUVAS goat care protocols.');
  };

  const handlePinDigitPress = (digit: string) => {
    if (isUnlocked) return;
    if (pinResetTimerRef.current !== null) {
      window.clearTimeout(pinResetTimerRef.current);
      pinResetTimerRef.current = null;
    }
    setPinError(null);
    const nextPin = (pinInput + digit).slice(0, targetPinLength);
    setPinInput(nextPin);

    if (nextPin.length === targetPinLength) {
      if (nextPin === state.settings.adminPin) {
        setIsUnlocked(true);
        setPinError(null);
      } else {
        setPinError('Incorrect Passcode (Default: 1234)');
        pinResetTimerRef.current = window.setTimeout(() => {
          setPinInput('');
          pinResetTimerRef.current = null;
        }, 420);
      }
    }
  };

  const handlePinBackspace = () => {
    setPinError(null);
    setPinInput((prev) => prev.slice(0, -1));
  };

  const handlePinClear = () => {
    if (pinResetTimerRef.current !== null) {
      window.clearTimeout(pinResetTimerRef.current);
      pinResetTimerRef.current = null;
    }
    setPinError(null);
    setPinInput('');
  };

  useEffect(() => {
    if (isUnlocked || activeSection !== 'lock') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handlePinDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlePinBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleExportJson = () => {
    const payload = JSON.stringify(state, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `capra-herd-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onMarkBackupExported();
    setStatusMessage('Backup JSON downloaded to device.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validated = validateBackupJson(text);
      if (!validated) {
        setStatusMessage('Invalid backup JSON format. No changes applied.');
        return;
      }
      onImportState(validated);
      setStatusMessage(`Restored ${validated.goats.length} goat profiles successfully.`);
    } catch {
      setStatusMessage('Could not read the selected backup file.');
    }
  };

  const handleSaveNewPin = () => {
    const cleaned = newPin.trim();
    if (!/^\d{4,}$/.test(cleaned)) {
      setStatusMessage('PIN must be at least 4 numeric digits.');
      return;
    }
    onUpdatePin(cleaned);
    setNewPin('');
    setStatusMessage('Admin backup PIN updated.');
  };

  const handleEnableAndTestBgNotif = async () => {
    setIsTestingBgNotif(true);
    setBgNotifMsg(null);
    const res = await enableAndTestBackgroundNotification(
      state.goats,
      vetMemory.rules
    );
    if (res.permission === 'granted') {
      onToggleNotifications(true);
    } else if (res.permission === 'denied') {
      onToggleNotifications(false);
    }
    setBgNotifMsg(res.message);
    setIsTestingBgNotif(false);
  };

  return (
    <div
      className="ios-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ios-glass w-full max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/15">
          <div className="flex items-center gap-2">
            {isUnlocked ? (
              <ShieldCheck className="h-5 w-5 text-[#30D158]" />
            ) : (
              <Lock className="h-5 w-5 text-[#0A84FF]" />
            )}
            <h3 className="ios-title text-base font-semibold text-white">
              {isUnlocked ? 'Settings & Backup' : 'Settings & Admin Lock'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sleek iOS 26 Liquid Glass Section Switcher */}
        <div className="ios-dock-capsule mt-3.5 grid grid-cols-3 gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => setActiveSection('lock')}
            className={`min-h-[38px] rounded-full text-xs font-medium transition ${
              activeSection === 'lock'
                ? 'ios-dock-active text-white'
                : 'text-[#8E8E93] hover:text-white'
            }`}
          >
            {isUnlocked ? 'Backup' : 'Passcode'}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('themes')}
            className={`min-h-[38px] rounded-full text-xs font-medium transition ${
              activeSection === 'themes'
                ? 'ios-dock-active text-white'
                : 'text-[#8E8E93] hover:text-white'
            }`}
          >
            Themes
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('memory')}
            className={`min-h-[38px] rounded-full text-xs font-medium transition ${
              activeSection === 'memory'
                ? 'ios-dock-active text-white'
                : 'text-[#8E8E93] hover:text-white'
            }`}
          >
            Vet Memory
          </button>
        </div>

        {/* Section 1: iOS 26 Lock Screen Circular Passcode Keypad / Unlocked Backup */}
        {activeSection === 'lock' && (
          <>
            {!isUnlocked ? (
              <div className="mt-5 flex flex-col items-center">
                <p className="ios-title text-lg font-normal text-white">
                  Enter Passcode
                </p>
                <p className="mt-0.5 text-[11px] font-normal text-[#8E8E93] tabular-nums">
                  Admin Backup &amp; Data Lock · Default PIN 1234
                </p>

                {/* Hollow Circular Passcode Indicator Dots */}
                <div
                  className="mt-5 flex items-center justify-center gap-4"
                  aria-label={`${pinInput.length} of ${targetPinLength} digits entered`}
                >
                  {Array.from({ length: targetPinLength }).map((_, idx) => {
                    const filled = idx < pinInput.length;
                    return (
                      <span
                        key={idx}
                        className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                          filled
                            ? activeTheme.isLight
                              ? 'bg-slate-900 border-slate-900 scale-105'
                              : 'bg-white border-white scale-105 shadow-[0_0_10px_rgba(255,255,255,0.55)]'
                            : activeTheme.isLight
                              ? 'border-slate-900/45 bg-transparent'
                              : 'border-white/60 bg-transparent'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="min-h-[22px] mt-2.5 flex items-center justify-center">
                  {pinError && (
                    <p className="text-xs font-medium text-[#FF9F0A]">{pinError}</p>
                  )}
                </div>

                {/* Circular 72x72 Frosted Glass Numeric Keypad */}
                <div className="mt-3 grid grid-cols-3 gap-x-5 gap-y-3.5 justify-items-center">
                  {PIN_KEYPAD_ROWS.flat().map((item) => (
                    <button
                      key={item.digit}
                      type="button"
                      onClick={() => handlePinDigitPress(item.digit)}
                      aria-label={`Digit ${item.digit}`}
                      className="ios-pin-key flex flex-col items-center justify-center text-white select-none"
                    >
                      <span className="text-[29px] font-light leading-none tabular-nums">
                        {item.digit}
                      </span>
                      {item.letters ? (
                        <span className="mt-1 text-[9px] font-medium tracking-[0.18em] opacity-75">
                          {item.letters}
                        </span>
                      ) : (
                        <span className="mt-1 text-[9px] opacity-0">0</span>
                      )}
                    </button>
                  ))}

                  <div className="h-[72px] w-[72px]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => handlePinDigitPress('0')}
                    aria-label="Digit 0"
                    className="ios-pin-key flex flex-col items-center justify-center text-white select-none"
                  >
                    <span className="text-[29px] font-light leading-none tabular-nums">
                      0
                    </span>
                  </button>
                  <div className="h-[72px] w-[72px]" aria-hidden="true" />
                </div>

                {/* Clean Text-Only Cancel & Clear Actions Below Keypad */}
                <div className="mt-5 flex w-full max-w-[260px] items-center justify-between px-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-3 text-sm font-normal text-[#D1D1D6] hover:text-white transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={pinInput.length > 0 ? handlePinClear : onClose}
                    className="min-h-[40px] px-3 text-sm font-normal text-[#D1D1D6] hover:text-white transition"
                  >
                    {pinInput.length > 0 ? 'Clear' : 'Done'}
                  </button>
                </div>

                <div className="mt-4 w-full pt-3.5 border-t border-white/15 space-y-2.5">
                  <button
                    type="button"
                    disabled={isTestingBgNotif}
                    onClick={handleEnableAndTestBgNotif}
                    className="ios-emerald-btn flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium disabled:opacity-60"
                  >
                    {isTestingBgNotif ? (
                      <Loader2 className="h-4 w-4 animate-spin stroke-[2]" />
                    ) : (
                      <Bell className="h-4 w-4 stroke-[2] text-[#30D158]" />
                    )}
                    <span>
                      {isTestingBgNotif
                        ? 'Testing Background Alert...'
                        : 'Enable & Test Background Notification'}
                    </span>
                  </button>

                  {bgNotifMsg && (
                    <p className="rounded-2xl border border-white/18 bg-white/[0.06] px-3 py-2 text-[11px] leading-snug text-white">
                      {bgNotifMsg}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-normal text-[#8E8E93]">
                      Install Offline App
                    </span>
                    <PWAInstallButton compact />
                  </div>

                  {/* About / App Profile Card */}
                  <div className="mt-2 rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 space-y-2.5">
                    <div className="flex items-center gap-3">
                      <img
                        src="./icon-192.png"
                        alt="Capra App Icon"
                        className="h-11 w-11 shrink-0 rounded-2xl border border-white/25 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#8E8E93]">
                          About / App Profile
                        </p>
                        <h4 className="ios-title text-sm font-semibold text-white truncate">
                          Capra — Smart Herd Monitor
                        </h4>
                        <p className="text-[11px] font-normal text-[#D1D1D6] leading-snug">
                          Offline-First Goat Health &amp; Herd Intelligence
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#30D158]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#30D158]" />
                        Offline Storage Active
                      </span>
                      <span className="font-light text-[#8E8E93] tabular-nums">
                        {storageKB} KB · {state.goats.length}{' '}
                        {state.goats.length === 1 ? 'goat' : 'goats'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="ios-blue-btn flex items-center justify-center gap-2 rounded-full py-3 px-3 text-xs font-medium min-h-[48px]"
                  >
                    <Download className="h-4 w-4 stroke-[2]" />
                    <span>Export JSON</span>
                  </button>

                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    className="ios-pill flex items-center justify-center gap-2 rounded-full py-3 px-3 text-xs font-medium text-white min-h-[48px]"
                  >
                    <Upload className="h-4 w-4 stroke-[2] text-[#30D158]" />
                    <span>Restore JSON</span>
                  </button>
                </div>

                {statusMessage && (
                  <p className="rounded-2xl border border-[#30D158]/30 bg-[#30D158]/10 px-3 py-2 text-xs text-[#30D158]">
                    {statusMessage}
                  </p>
                )}

                {/* About / App Profile & Offline Storage Card */}
                <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 text-xs text-[#D1D1D6] space-y-2.5">
                  <div className="flex items-center gap-3 pb-2 border-b border-white/10">
                    <img
                      src="./icon-192.png"
                      alt="Capra App Icon"
                      className="h-11 w-11 shrink-0 rounded-2xl border border-white/25 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-[#8E8E93]">
                        About / App Profile
                      </p>
                      <h4 className="ios-title text-sm font-semibold text-white truncate">
                        Capra — Smart Herd Monitor
                      </h4>
                      <p className="text-[11px] font-normal text-[#D1D1D6] leading-snug">
                        Offline-First Goat Health &amp; Herd Intelligence
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span>Offline Storage Status</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#30D158] tabular-nums">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#30D158]" />
                        Ready ({storageKB} KB)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Registered Goats</span>
                      <span className="font-light tabular-nums text-white">
                        {state.goats.length}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Ledger Entries</span>
                      <span className="font-light tabular-nums text-white">
                        {(state.ledgerEntries ?? []).length}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-normal text-[#8E8E93]">
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Change Admin PIN</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      value={newPin}
                      onChange={(e) =>
                        setNewPin(e.target.value.replace(/[^0-9]/g, ''))
                      }
                      placeholder="New 4+ digit PIN"
                      className="flex-1 min-h-[44px] rounded-2xl border border-white/20 bg-white/[0.06] px-3.5 text-sm text-white tabular-nums focus:border-white/45 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveNewPin}
                      className="ios-pill rounded-full px-4 text-xs font-semibold text-[#0A84FF] min-h-[44px]"
                    >
                      Update
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-white/15 pt-3">
                  <button
                    type="button"
                    disabled={isTestingBgNotif}
                    onClick={handleEnableAndTestBgNotif}
                    className="ios-emerald-btn flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium disabled:opacity-60"
                  >
                    {isTestingBgNotif ? (
                      <Loader2 className="h-4 w-4 animate-spin stroke-[2]" />
                    ) : (
                      <Bell className="h-4 w-4 stroke-[2] text-[#30D158]" />
                    )}
                    <span>
                      {isTestingBgNotif
                        ? 'Testing Background Alert...'
                        : 'Enable & Test Background Notification'}
                    </span>
                  </button>

                  {bgNotifMsg && (
                    <p className="rounded-2xl border border-white/18 bg-white/[0.06] px-3 py-2 text-[11px] leading-snug text-white">
                      {bgNotifMsg}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-normal text-[#8E8E93]">
                      Home Screen App
                    </span>
                    <PWAInstallButton />
                  </div>
                </div>

                <div className="border-t border-white/15 pt-3">
                  {!confirmClearAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#FF453A]/35 bg-[#FF453A]/12 text-xs font-semibold text-[#FF453A] hover:bg-[#FF453A]/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear All Data</span>
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllData();
                          setConfirmClearAll(false);
                          setStatusMessage('All herd data cleared.');
                        }}
                        className="flex-1 min-h-[44px] rounded-full bg-[#FF453A] text-xs font-semibold text-white"
                      >
                        Confirm Clear All
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="ios-pill flex-1 min-h-[44px] rounded-full text-xs font-medium text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Section 2: Appearance / Background Theme Selector */}
        {activeSection === 'themes' && (
          <section className="mt-4 rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Palette className="h-4 w-4 shrink-0 text-[#0A84FF]" />
                <h4 className="ios-title text-xs sm:text-sm font-semibold text-white truncate">
                  Appearance / Background Theme
                </h4>
              </div>
              <span className="text-[11px] font-normal text-[#8E8E93] shrink-0">
                {activeTheme.label}
              </span>
            </div>

            {/* 5 Curated Circular Swatches */}
            <div className="flex items-center justify-between gap-2 py-1">
              {THEME_PRESETS.map((preset) => {
                const isSelected = themePref.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateTheme({
                        presetId: preset.id,
                        customColor: preset.bgColor,
                      })
                    }
                    aria-label={`Select ${preset.label} theme`}
                    title={preset.label}
                    className="flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90"
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                        isSelected
                          ? 'border-[#0A84FF] ring-2 ring-[#0A84FF]/40 scale-105'
                          : preset.isLight
                            ? 'border-slate-400/60'
                            : 'border-white/30'
                      }`}
                      style={{ backgroundColor: preset.swatchColor }}
                    >
                      {isSelected && (
                        <Check
                          className={`h-4 w-4 stroke-[2.75] ${
                            preset.isLight ? 'text-slate-900' : 'text-white'
                          }`}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Color Picker + Reset */}
            <div className="grid grid-cols-2 gap-2">
              <label className="ios-pill relative flex min-h-[42px] cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full px-3 py-2 text-xs font-medium text-white">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                  style={{
                    backgroundColor:
                      themePref.presetId === 'custom'
                        ? themePref.customColor
                        : activeTheme.bgColor,
                  }}
                />
                <span>Custom Color</span>
                <input
                  type="color"
                  aria-label="Pick custom background color"
                  value={
                    themePref.presetId === 'custom'
                      ? themePref.customColor
                      : activeTheme.bgColor
                  }
                  onChange={(e) =>
                    onUpdateTheme({
                      presetId: 'custom',
                      customColor: e.target.value,
                    })
                  }
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>

              <button
                type="button"
                onClick={() => onUpdateTheme(DEFAULT_THEME_PREFERENCE)}
                className="ios-pill flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-white"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#8E8E93]" />
                <span>Reset</span>
              </button>
            </div>

            {themePref.presetId === 'custom' && (
              <p className="text-[11px] text-[#8E8E93]">
                Custom hex{' '}
                <span className="font-mono-tabular font-semibold text-[#0A84FF]">
                  {themePref.customColor.toUpperCase()}
                </span>{' '}
                · Auto contrast:{' '}
                {isLightHexColor(themePref.customColor) ? 'Light Glass' : 'Dark Glass'}
              </p>
            )}
          </section>
        )}

        {/* Section 3: Veterinary Memory (Gov & Official Vet Data) Panel */}
        {activeSection === 'memory' && (
          <section className="mt-4 rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Database className="h-4 w-4 shrink-0 text-[#30D158]" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="ios-title text-xs sm:text-sm font-semibold text-white">
                      Veterinary Memory (Gov &amp; Official Vet Data)
                    </h4>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#30D158]/15 border border-[#30D158]/35 px-2 py-0.5 text-[10px] font-semibold text-[#30D158]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#30D158]" />
                      {vetMemory.lastSyncedISO ? 'Auto-Synced' : 'Offline Ready'}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#8E8E93] truncate">
                    {vetMemory.lastSyncedISO
                      ? `Last Auto-Sync: ${formatDateBulletTime(vetMemory.lastSyncedISO)} · ${
                          vetMemory.lastSyncSource || 'ICAR / TANUVAS'
                        }`
                      : vetMemory.lastAutoSyncStatus ||
                        'Master TANUVAS / ICAR / DAHD protocols active'}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/35 px-2 py-0.5 text-[10.5px] font-medium text-[#0A84FF] tabular-nums shrink-0">
                {vetMemory.rules.length} rules
              </span>
            </div>

            {/* Search / Official Lookup Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8E8E93]" />
              <input
                type="text"
                value={memorySearch}
                onChange={(e) => setMemorySearch(e.target.value)}
                placeholder="Search or lookup medicine..."
                className="w-full min-h-[40px] rounded-2xl border border-white/20 bg-white/[0.06] pl-9 pr-3 text-xs text-white placeholder:text-[#8E8E93]/70 focus:border-white/45 focus:outline-none"
              />
            </div>

            {/* Sync Trusted Vet Data + Add Rule Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSyncingMemory}
                onClick={handleSyncMemory}
                className="ios-blue-btn flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium disabled:opacity-60"
              >
                {isSyncingMemory ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[2]" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 stroke-[2]" />
                )}
                <span>{isSyncingMemory ? 'Syncing...' : 'Sync Trusted Vet Data'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddRuleForm((prev) => !prev)}
                className="ios-pill flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2] text-[#30D158]" />
                <span>{showAddRuleForm ? 'Close Form' : 'Add Protocol'}</span>
              </button>
            </div>

            {memorySyncMsg && (
              <p className="rounded-xl border border-[#0A84FF]/30 bg-[#0A84FF]/10 px-3 py-2 text-[11px] text-[#D1D1D6]">
                {memorySyncMsg}
              </p>
            )}

            {showAddRuleForm && (
              <form
                onSubmit={handleAddCustomRule}
                className="rounded-2xl border border-white/15 bg-white/[0.04] p-3 space-y-2"
              >
                <input
                  type="text"
                  required
                  value={newRuleName}
                  onChange={(e) => setNewRuleName(e.target.value)}
                  placeholder="Medicine name (e.g., B-Complex Tonic)"
                  className="w-full min-h-[38px] rounded-xl border border-white/20 bg-white/[0.06] px-3 text-xs text-white focus:border-white/45 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newRuleCategory}
                    onChange={(e) =>
                      setNewRuleCategory(e.target.value as VetMedicineCategory)
                    }
                    className="min-h-[38px] rounded-xl border border-white/20 bg-[#1C1C1E] px-2.5 text-xs text-white focus:border-white/45 focus:outline-none"
                  >
                    <option value="dewormer">Dewormer</option>
                    <option value="vaccine">Vaccine</option>
                    <option value="antibiotic">Antibiotic</option>
                    <option value="antipyretic">Fever / Pain</option>
                    <option value="mineral">Mineral / Tonic</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={newRuleDaysInput}
                    onChange={(e) =>
                      setNewRuleDaysInput(e.target.value.replace(/[^0-9]/g, ''))
                    }
                    placeholder="Repeat days (90)"
                    className="min-h-[38px] rounded-xl border border-white/20 bg-white/[0.06] px-3 text-xs text-white tabular-nums focus:border-white/45 focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={newRuleDosage}
                  onChange={(e) => setNewRuleDosage(e.target.value)}
                  placeholder="Dosage frequency (optional)"
                  className="w-full min-h-[38px] rounded-xl border border-white/20 bg-white/[0.06] px-3 text-xs text-white focus:border-white/45 focus:outline-none"
                />
                <input
                  type="text"
                  value={newRuleSafety}
                  onChange={(e) => setNewRuleSafety(e.target.value)}
                  placeholder="Pregnancy safety note (optional)"
                  className="w-full min-h-[38px] rounded-xl border border-white/20 bg-white/[0.06] px-3 text-xs text-white focus:border-white/45 focus:outline-none"
                />
                <input
                  type="text"
                  value={newRuleFollowUp}
                  onChange={(e) => setNewRuleFollowUp(e.target.value)}
                  placeholder="Next follow-up medicine (optional)"
                  className="w-full min-h-[38px] rounded-xl border border-white/20 bg-white/[0.06] px-3 text-xs text-white focus:border-white/45 focus:outline-none"
                />
                <button
                  type="submit"
                  className="ios-emerald-btn w-full min-h-[38px] rounded-full text-xs font-semibold"
                >
                  Save to Offline Memory
                </button>
              </form>
            )}

            {/* Cached Veterinary Memory List */}
            <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
              {filteredMemoryRules.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center space-y-2">
                  <p className="text-[11px] text-[#8E8E93]">
                    No cached protocol matched &ldquo;{memorySearch}&rdquo;. Tap Sync Trusted
                    Vet Data above to lookup online.
                  </p>
                  {vetMemory.rules.length === 0 && (
                    <button
                      type="button"
                      onClick={handleResetDefaultMemory}
                      className="ios-pill rounded-full px-3 py-1 text-[11px] font-semibold text-[#0A84FF]"
                    >
                      Restore ICAR / TANUVAS Defaults
                    </button>
                  )}
                </div>
              ) : (
                filteredMemoryRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-start justify-between gap-2.5 rounded-2xl border border-white/12 bg-white/[0.04] p-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-white leading-snug">
                          {rule.medicineName}
                        </span>
                        <span className="rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/30 px-2 py-0.5 text-[10px] font-medium text-[#0A84FF] tabular-nums">
                          {rule.repeatIntervalDays}d
                        </span>
                        <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] text-[#8E8E93]">
                          {rule.source}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#D1D1D6] leading-snug">
                        {rule.dosageFrequency}
                      </p>
                      <p className="text-[10.5px] text-[#8E8E93] leading-snug">
                        {rule.pregnancySafety}
                      </p>
                      {rule.nextFollowUpMedicine && (
                        <p className="text-[10.5px] text-[#30D158] leading-snug">
                          Follow-up: {rule.nextFollowUpMedicine}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMemoryRule(rule.id)}
                      aria-label={`Delete ${rule.medicineName}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8E8E93] hover:bg-red-500/15 hover:text-[#FF453A]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {vetMemory.rules.length < DEFAULT_VET_MEMORY_RULES.length && (
              <button
                type="button"
                onClick={handleResetDefaultMemory}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0A84FF] hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Restore Default ICAR / TANUVAS Protocols</span>
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

interface NotificationsModalProps {
  goats: GoatProfile[];
  vetRules?: VetMemoryRule[];
  weatherAlert?: WeatherHealthAlert | null;
  notificationsEnabled: boolean;
  onToggleNotifications: (enabled: boolean) => void;
  onClose: () => void;
  onSelectGoat: (goatId: string) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  goats,
  vetRules = DEFAULT_VET_MEMORY_RULES,
  weatherAlert,
  notificationsEnabled,
  onToggleNotifications,
  onClose,
  onSelectGoat,
}) => {
  const [perm, setPerm] = useState(() => getBrowserNotificationPermission());
  const [feedback, setFeedback] = useState<string | null>(null);

  const dueSoon = goats
    .map((goat) => ({
      goat,
      daysRemaining: calculateDaysRemainingFromISO(
        goat.nextDueDateISO,
        goat.nextDoseDays
      ),
      symptomFollowUp: evaluateSymptomFollowUp(goat),
      kiddingStatus: getPregnancyTrackerStatus(goat),
    }))
    .filter(
      ({ daysRemaining, symptomFollowUp, kiddingStatus }) =>
        daysRemaining <= 7 ||
        symptomFollowUp.hasSymptomFollowUp ||
        kiddingStatus.stageAlert === 'prep-15d' ||
        kiddingStatus.stageAlert === 'due-today'
    )
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  const handleEnableBrowserAlerts = async () => {
    const res = await enableAndTestBackgroundNotification(goats, vetRules);
    setPerm(res.permission);
    if (res.permission === 'granted') {
      onToggleNotifications(true);
    } else if (res.permission === 'denied') {
      onToggleNotifications(false);
    }
    setFeedback(res.message);
  };

  const handleTestReminder = async () => {
    const top = dueSoon[0]?.goat ?? goats[0];
    const topDays = dueSoon[0]?.daysRemaining ?? top?.nextDoseDays ?? 0;
    if (!top) {
      const res = await enableAndTestBackgroundNotification(goats, vetRules);
      setPerm(res.permission);
      setFeedback(res.message);
      return;
    }
    const sent = await triggerLocalNotification(
      'Capra — Dose Reminder',
      `Goat ${top.rollNo} (${top.name}) — ${
        top.nextMedicineName || 'Next medicine'
      } due in ${Math.max(0, topDays)} days.`
    );
    setFeedback(
      sent
        ? 'Background Service Worker reminder notification dispatched.'
        : 'Enable browser permission above to receive system notifications.'
    );
  };

  return (
    <div
      className="ios-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ios-glass w-full max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/15">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#0A84FF]" />
            <h3 className="ios-title text-base font-semibold text-white">
              Medicine &amp; Health Reminders
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminders modal"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Browser Notifications</p>
                <p className="text-xs font-normal text-[#8E8E93]">
                  Permission: <span className="capitalize text-white">{perm}</span>
                </p>
              </div>
              {perm === 'granted' && notificationsEnabled ? (
                <button
                  type="button"
                  onClick={handleTestReminder}
                  className="ios-pill rounded-full px-3.5 py-2 text-xs font-medium text-[#30D158] min-h-[40px]"
                >
                  Test Alert
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnableBrowserAlerts}
                  className="ios-blue-btn rounded-full px-3.5 py-2 text-xs font-semibold min-h-[40px]"
                >
                  Enable Alerts
                </button>
              )}
            </div>
            {feedback && <p className="text-xs text-[#30D158]">{feedback}</p>}
          </div>

          {weatherAlert && (
            <div className="rounded-2xl border border-[#0A84FF]/40 bg-[#0A84FF]/12 p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0A84FF]">
                <CloudRain className="h-4 w-4 shrink-0" />
                <span>{weatherAlert.headline}</span>
              </div>
              <p className="text-xs text-white leading-snug">{weatherAlert.detail}</p>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#8E8E93]">
              Upcoming Doses, Kidding &amp; Note Follow-Ups
            </p>
            {dueSoon.length === 0 ? (
              <p className="text-sm text-[#8E8E93] py-3">
                No urgent doses, kidding alerts, or symptom follow-ups right now.
              </p>
            ) : (
              dueSoon.map(({ goat, daysRemaining, symptomFollowUp, kiddingStatus }) => (
                <button
                  key={goat.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectGoat(goat.id);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-3 text-left hover:border-[#0A84FF]/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {goat.avatarUrl ? (
                      <img
                        src={goat.avatarUrl}
                        alt={goat.name}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#0A84FF]/40 bg-[#0A84FF]/15 text-[11px] font-bold text-[#0A84FF]">
                        {goat.rollNo}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {goat.rollNo} · {goat.name}
                      </p>
                      <p className="truncate text-xs text-[#8E8E93]">
                        {goat.nextMedicineName || 'Next Dose'} ·{' '}
                        {daysRemaining < 0
                          ? `Overdue ${Math.abs(daysRemaining)}d`
                          : daysRemaining === 0
                            ? 'Due today'
                            : `In ${daysRemaining} days`}
                      </p>
                      {symptomFollowUp.hasSymptomFollowUp && (
                        <p className="truncate text-[11px] font-medium text-[#FF9F0A]">
                          24h Check: {symptomFollowUp.symptomLabel}
                        </p>
                      )}
                      {(kiddingStatus.stageAlert === 'prep-15d' ||
                        kiddingStatus.stageAlert === 'due-today') &&
                        kiddingStatus.badgeLabel && (
                          <p className="truncate text-[11px] font-medium text-[#30D158]">
                            {kiddingStatus.badgeLabel} ({kiddingStatus.expectedDateLabel})
                          </p>
                        )}
                    </div>
                  </div>
                  <Check className="h-4 w-4 text-[#30D158] shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface LogWeightModalProps {
  goat: GoatProfile;
  onClose: () => void;
  onSave: (goatId: string, log: WeightLog) => void;
}

export const LogWeightModal: React.FC<LogWeightModalProps> = ({
  goat,
  onClose,
  onSave,
}) => {
  const [weightInput, setWeightInput] = useState('');
  const [dateInput, setDateInput] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [noteInput, setNoteInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    const chosenDate = dateInput
      ? new Date(`${dateInput}T12:00:00`).toISOString()
      : new Date().toISOString();

    onSave(goat.id, {
      id: `wt-${Date.now()}`,
      goatId: goat.id,
      weightKg: Number(parsed.toFixed(2)),
      timestampISO: chosenDate,
      notes: noteInput.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="ios-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ios-glass w-full max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/15">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#30D158]" />
            <h3 className="ios-title text-base font-semibold text-white">
              Log Weight — {goat.rollNo} {goat.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close weight modal"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="goat-weight-kg"
              className="block text-xs font-normal text-[#8E8E93] mb-1.5"
            >
              Weight (kg)
            </label>
            <input
              id="goat-weight-kg"
              type="text"
              inputMode="decimal"
              required
              autoFocus
              value={weightInput}
              onChange={(e) =>
                setWeightInput(e.target.value.replace(/[^0-9.]/g, ''))
              }
              placeholder="e.g., 24.5"
              className="w-full min-h-[48px] rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-3 text-base font-medium text-white tabular-nums placeholder:text-[#8E8E93]/65 focus:border-white/45 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="goat-weight-date"
              className="block text-xs font-normal text-[#8E8E93] mb-1.5"
            >
              Measurement Date
            </label>
            <input
              id="goat-weight-date"
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-2.5 text-sm text-white tabular-nums focus:border-white/45 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="goat-weight-note"
              className="block text-xs font-normal text-[#8E8E93] mb-1.5"
            >
              Note (Optional)
            </label>
            <input
              id="goat-weight-note"
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="e.g., Monthly check / After kidding"
              className="w-full min-h-[46px] rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-2.5 text-sm text-white placeholder:text-[#8E8E93]/65 focus:border-white/45 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="ios-emerald-btn w-full min-h-[48px] rounded-full py-3 text-sm font-semibold"
          >
            Save Weight Record
          </button>
        </form>
      </div>
    </div>
  );
};

interface PregnancyDatePromptModalProps {
  goat: GoatProfile;
  triggeredFromNote?: boolean;
  onClose: () => void;
  onSaveBreedingDate: (goatId: string, breedingDateISO: string | null) => void;
}

export const PregnancyDatePromptModal: React.FC<PregnancyDatePromptModalProps> = ({
  goat,
  triggeredFromNote = false,
  onClose,
  onSaveBreedingDate,
}) => {
  const [dateInput, setDateInput] = useState(() =>
    goat.pregnancyStartDateISO
      ? goat.pregnancyStartDateISO.slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );

  const previewExpectedISO = dateInput
    ? computeExpectedKiddingDateISO(`${dateInput}T12:00:00`)
    : null;
  const previewDateLabel = previewExpectedISO
    ? new Date(previewExpectedISO).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateInput) return;
    onSaveBreedingDate(goat.id, new Date(`${dateInput}T12:00:00`).toISOString());
    onClose();
  };

  return (
    <div
      className="ios-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ios-glass w-full max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/15">
          <div className="flex items-center gap-2">
            <Baby className="h-5 w-5 text-[#30D158]" />
            <h3 className="ios-title text-base font-semibold text-white">
              150-Day Pregnancy Tracker
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pregnancy tracker modal"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {triggeredFromNote && (
            <div className="rounded-2xl border border-[#30D158]/35 bg-[#30D158]/10 px-3.5 py-2.5 text-xs text-white leading-snug">
              Pregnancy noted for{' '}
              <span className="font-semibold">
                {goat.rollNo} {goat.name}
              </span>
              . Set the breeding/conception date to track the 150-day kidding countdown automatically.
            </div>
          )}

          <div>
            <label
              htmlFor="breeding-date-input"
              className="block text-xs font-normal text-[#8E8E93] mb-1.5"
            >
              Pregnancy / Breeding Date ({goat.rollNo} {goat.name})
            </label>
            <input
              id="breeding-date-input"
              type="date"
              required
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-3 text-sm text-white tabular-nums focus:border-white/45 focus:outline-none"
            />
          </div>

          {previewDateLabel && (
            <div className="rounded-2xl border border-[#0A84FF]/35 bg-[#0A84FF]/10 px-3.5 py-2.5 space-y-1">
              <p className="text-xs font-semibold text-[#0A84FF] tabular-nums">
                Expected Kidding Date (+150 Days): {previewDateLabel}
              </p>
              <p className="text-[11px] font-normal text-[#D1D1D6]">
                Automated reminders will alert 15 days before (for nutrition/mineral prep) and on the due date.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="submit"
              className="ios-emerald-btn w-full min-h-[48px] rounded-full py-3 text-sm font-semibold"
            >
              Save 150-Day Kidding Tracker
            </button>

            {goat.pregnancyStartDateISO && (
              <button
                type="button"
                onClick={() => {
                  onSaveBreedingDate(goat.id, null);
                  onClose();
                }}
                className="w-full min-h-[44px] rounded-full border border-[#FF453A]/35 bg-[#FF453A]/12 text-xs font-semibold text-[#FF453A] hover:bg-[#FF453A]/20"
              >
                Clear Pregnancy Date
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

