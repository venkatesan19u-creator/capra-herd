import type { GoatProfile, VetMemoryRule } from '../types';
import { matchVetMemory } from './vetMemory';

const WEATHER_CACHE_KEY = 'smart_goat_care_weather_cache_v1';
const DEFAULT_TN_LAT = 11.1271;
const DEFAULT_TN_LON = 78.6569;

export interface WeatherForecastCache {
  fetchedAtISO: string;
  latitude: number;
  longitude: number;
  locationLabel: string;
  dailyDates: string[];
  precipitationMm: number[];
  maxHumidityPct: number[];
  totalNext3DaysRainMm: number;
  maxNext3DaysHumidity: number;
  heavyRainExpected: boolean;
  isMonsoonSeason: boolean;
}

export interface WeatherHealthAlert {
  id: string;
  severity: 'rain' | 'monsoon';
  headline: string;
  detail: string;
  affectedGoatIds: string[];
  recommendedAction: string;
}

export function isSeasonalMonsoonPeriod(date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1-12
  // Southwest Monsoon (Jun-Sep) & Northeast Monsoon (Oct-Dec)
  return month >= 6 && month <= 12;
}

export function loadCachedWeatherForecast(): WeatherForecastCache | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherForecastCache;
    if (!parsed || !Array.isArray(parsed.precipitationMm)) return null;
    if (parsed.locationLabel === 'Tamil Nadu') {
      parsed.locationLabel = 'Default Region';
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveWeatherCache(cache: WeatherForecastCache): void {
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

async function getGrantedCoordinates(): Promise<{
  lat: number;
  lon: number;
  label: string;
}> {
  const fallback = {
    lat: DEFAULT_TN_LAT,
    lon: DEFAULT_TN_LON,
    label: 'Default Region',
  };

  if (
    typeof navigator === 'undefined' ||
    !('geolocation' in navigator) ||
    !('permissions' in navigator)
  ) {
    return fallback;
  }

  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    if (status.state !== 'granted') {
      return fallback;
    }

    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false,
        timeout: 4500,
        maximumAge: 60 * 60 * 1000,
      });
    });
    return {
      lat: Number(pos.coords.latitude.toFixed(4)),
      lon: Number(pos.coords.longitude.toFixed(4)),
      label: 'Local Farm GPS',
    };
  } catch {
    return fallback;
  }
}

export async function refreshWeatherForecastSilently(
  force = false
): Promise<WeatherForecastCache | null> {
  const existing = loadCachedWeatherForecast();
  if (!force && existing) {
    const ageMs = Date.now() - new Date(existing.fetchedAtISO).getTime();
    if (ageMs >= 0 && ageMs < 6 * 60 * 60 * 1000) {
      return existing;
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return existing;
  }

  try {
    const { lat, lon, label } = await getGrantedCoordinates();
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=precipitation_sum,relative_humidity_2m_max&timezone=auto&forecast_days=5`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return existing;
    const json = (await res.json()) as {
      daily?: {
        time?: string[];
        precipitation_sum?: Array<number | null>;
        relative_humidity_2m_max?: Array<number | null>;
      };
    };

    const dailyDates = json.daily?.time ?? [];
    const precipitationMm = (json.daily?.precipitation_sum ?? []).map((v) =>
      typeof v === 'number' && Number.isFinite(v) ? v : 0
    );
    const maxHumidityPct = (json.daily?.relative_humidity_2m_max ?? []).map((v) =>
      typeof v === 'number' && Number.isFinite(v) ? v : 0
    );

    const next3Rain = precipitationMm.slice(0, 3);
    const totalNext3DaysRainMm = Number(
      next3Rain.reduce((sum, mm) => sum + mm, 0).toFixed(1)
    );
    const maxSingleDayRain = next3Rain.reduce((m, mm) => Math.max(m, mm), 0);
    const maxNext3DaysHumidity = maxHumidityPct
      .slice(0, 3)
      .reduce((m, h) => Math.max(m, h), 0);

    const heavyRainExpected =
      totalNext3DaysRainMm >= 10 ||
      maxSingleDayRain >= 6 ||
      maxNext3DaysHumidity >= 85;

    const cache: WeatherForecastCache = {
      fetchedAtISO: new Date().toISOString(),
      latitude: lat,
      longitude: lon,
      locationLabel: label,
      dailyDates,
      precipitationMm,
      maxHumidityPct,
      totalNext3DaysRainMm,
      maxNext3DaysHumidity,
      heavyRainExpected,
      isMonsoonSeason: isSeasonalMonsoonPeriod(),
    };

    saveWeatherCache(cache);
    return cache;
  } catch {
    return existing;
  }
}

function daysSinceISO(iso: string): number {
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return 9999;
  return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
}

export function evaluateWeatherHealthAlert(
  goats: GoatProfile[],
  vetRules: VetMemoryRule[],
  weatherCache: WeatherForecastCache | null
): WeatherHealthAlert | null {
  if (goats.length === 0) return null;

  const isMonsoon = weatherCache?.isMonsoonSeason ?? isSeasonalMonsoonPeriod();
  const heavyRain = Boolean(weatherCache?.heavyRainExpected);
  const rainMm = weatherCache?.totalNext3DaysRainMm ?? 0;
  const maxHum = weatherCache?.maxNext3DaysHumidity ?? 0;

  if (!heavyRain && !isMonsoon) {
    return null;
  }

  const goatsNeedingPreventiveCare: Array<{
    goat: GoatProfile;
    missingEt: boolean;
    missingDeworm: boolean;
  }> = [];

  for (const goat of goats) {
    let hasRecentEt = false;
    let hasRecentDeworm = false;

    for (const log of goat.medicineLogs) {
      const ageDays = daysSinceISO(log.timestampISO);
      const matched =
        matchVetMemory(log.medicineName, vetRules) ||
        (log.scannedLabelText
          ? matchVetMemory(log.scannedLabelText, vetRules)
          : null);
      const text = `${log.medicineName} ${log.scannedLabelText ?? ''}`.toLowerCase();

      const isEt =
        matched?.id === 'vet-et' ||
        /enterotox|clostrid|\bet\b/.test(text);
      const isDeworm =
        matched?.category === 'dewormer' ||
        /albendazole|fenbendazole|ivermectin|deworm|worm/.test(text);

      if (isEt && ageDays <= 180) {
        hasRecentEt = true;
      }
      if (isDeworm && ageDays <= 90) {
        hasRecentDeworm = true;
      }
    }

    if (!hasRecentEt || !hasRecentDeworm) {
      goatsNeedingPreventiveCare.push({
        goat,
        missingEt: !hasRecentEt,
        missingDeworm: !hasRecentDeworm,
      });
    }
  }

  if (goatsNeedingPreventiveCare.length === 0) {
    return null;
  }

  const affectedLabels = goatsNeedingPreventiveCare
    .slice(0, 3)
    .map((item) => `${item.goat.rollNo} ${item.goat.name.split(' ')[0]}`)
    .join(', ');
  const extraCount =
    goatsNeedingPreventiveCare.length > 3
      ? ` +${goatsNeedingPreventiveCare.length - 3} more`
      : '';

  const needsEtCount = goatsNeedingPreventiveCare.filter((x) => x.missingEt).length;
  const needsDewormCount = goatsNeedingPreventiveCare.filter(
    (x) => x.missingDeworm
  ).length;

  const actionParts: string[] = [];
  if (needsEtCount > 0) actionParts.push('ET Vaccine');
  if (needsDewormCount > 0) actionParts.push('Deworming');
  const recommendedAction = actionParts.join(' & ');

  if (heavyRain) {
    const forecastStat =
      rainMm >= 6
        ? `${rainMm}mm rain expected`
        : `${maxHum}% high humidity`;
    return {
      id: `weather-rain-${new Date().toISOString().slice(0, 10)}`,
      severity: 'rain',
      headline: `Rain & Monsoon Alert (${forecastStat})`,
      detail: `${recommendedAction} due before wet weather for ${affectedLabels}${extraCount}.`,
      affectedGoatIds: goatsNeedingPreventiveCare.map((x) => x.goat.id),
      recommendedAction,
    };
  }

  return {
    id: `weather-monsoon-${new Date().toISOString().slice(0, 10)}`,
    severity: 'monsoon',
    headline: 'Seasonal Monsoon Preventive Reminder',
    detail: `Wet-season bloat & worm protection (${recommendedAction}) recommended for ${affectedLabels}${extraCount}.`,
    affectedGoatIds: goatsNeedingPreventiveCare.map((x) => x.goat.id),
    recommendedAction,
  };
}
