import type { VetMemoryRule } from '../types';
import { matchVetMemory } from './vetMemory';

interface TesseractLoggerMsg {
  status?: string;
  progress?: number;
}

interface TesseractGlobal {
  recognize: (
    image: string,
    langs: string,
    options?: {
      logger?: (m: TesseractLoggerMsg) => void;
    }
  ) => Promise<{ data?: { text?: string } }>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

export interface MedicineOcrResult {
  rawText: string;
  detectedMedicineName: string;
  matchedRule: VetMemoryRule | null;
  offlineUnavailable?: boolean;
}

const TESSERACT_CDN_URL =
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

interface PreprocessedImages {
  thresholdedDataUrl: string;
  grayscaleDataUrl: string;
}

interface VetKeywordEntry {
  keyword: string;
  displayName: string;
  ruleQuery: string;
  maxDistance: number;
}

const COMMON_VET_KEYWORDS: VetKeywordEntry[] = [
  { keyword: 'albomar', displayName: 'Albendazole (Albomar)', ruleQuery: 'albomar', maxDistance: 2 },
  { keyword: 'albendazole', displayName: 'Albendazole (Dewormer)', ruleQuery: 'albendazole', maxDistance: 2 },
  { keyword: 'albendazol', displayName: 'Albendazole (Dewormer)', ruleQuery: 'albendazole', maxDistance: 2 },
  { keyword: 'valbazen', displayName: 'Albendazole (Valbazen)', ruleQuery: 'albendazole', maxDistance: 2 },
  { keyword: 'fenbendazole', displayName: 'Fenbendazole (Safe Dewormer)', ruleQuery: 'fenbendazole', maxDistance: 2 },
  { keyword: 'fenbendazol', displayName: 'Fenbendazole (Safe Dewormer)', ruleQuery: 'fenbendazole', maxDistance: 2 },
  { keyword: 'panacur', displayName: 'Fenbendazole (Panacur)', ruleQuery: 'panacur', maxDistance: 1 },
  { keyword: 'fentas', displayName: 'Fenbendazole (Fentas)', ruleQuery: 'fentas', maxDistance: 1 },
  { keyword: 'ivermectin', displayName: 'Ivermectin (Parasite & Mange)', ruleQuery: 'ivermectin', maxDistance: 2 },
  { keyword: 'neomec', displayName: 'Ivermectin (Neomec)', ruleQuery: 'neomec', maxDistance: 1 },
  { keyword: 'ivomec', displayName: 'Ivermectin (Ivomec)', ruleQuery: 'ivomec', maxDistance: 1 },
  { keyword: 'hitek', displayName: 'Ivermectin (Hitek)', ruleQuery: 'hitek', maxDistance: 1 },
  { keyword: 'oxytetracycline', displayName: 'Oxytetracycline (Antibiotic)', ruleQuery: 'oxytetracycline', maxDistance: 3 },
  { keyword: 'terramycin', displayName: 'Oxytetracycline (Terramycin)', ruleQuery: 'terramycin', maxDistance: 2 },
  { keyword: 'enrofloxacin', displayName: 'Enrofloxacin (Antibiotic)', ruleQuery: 'enrofloxacin', maxDistance: 2 },
  { keyword: 'baytril', displayName: 'Enrofloxacin (Baytril)', ruleQuery: 'baytril', maxDistance: 1 },
  { keyword: 'meloxicam', displayName: 'Meloxicam + Paracetamol (Fever Care)', ruleQuery: 'meloxicam', maxDistance: 2 },
  { keyword: 'melonex', displayName: 'Meloxicam (Melonex)', ruleQuery: 'melonex', maxDistance: 1 },
  { keyword: 'paracetamol', displayName: 'Meloxicam + Paracetamol (Fever Care)', ruleQuery: 'paracetamol', maxDistance: 2 },
  { keyword: 'calcium', displayName: 'Calcium & Vitamin D3', ruleQuery: 'calcium', maxDistance: 1 },
  { keyword: 'ostovet', displayName: 'Calcium (Ostovet)', ruleQuery: 'ostovet', maxDistance: 1 },
  { keyword: 'calcimust', displayName: 'Calcium (Calcimust)', ruleQuery: 'calcimust', maxDistance: 2 },
  { keyword: 'liver tonic', displayName: 'Liver & Mineral Tonic', ruleQuery: 'liver tonic', maxDistance: 2 },
  { keyword: 'mineral tonic', displayName: 'Liver & Mineral Tonic', ruleQuery: 'mineral tonic', maxDistance: 2 },
  { keyword: 'mineral mixture', displayName: 'Liver & Mineral Tonic', ruleQuery: 'mineral mixture', maxDistance: 2 },
  { keyword: 'mineral', displayName: 'Liver & Mineral Tonic', ruleQuery: 'mineral', maxDistance: 1 },
  { keyword: 'brotone', displayName: 'Liver & Mineral Tonic (Brotone)', ruleQuery: 'brotone', maxDistance: 1 },
  { keyword: 'agrimin', displayName: 'Liver & Mineral Tonic (Agrimin)', ruleQuery: 'agrimin', maxDistance: 1 },
  { keyword: 'enterotoxaemia', displayName: 'Enterotoxaemia (ET) Vaccine', ruleQuery: 'enterotoxaemia', maxDistance: 3 },
  { keyword: 'ppr vaccine', displayName: 'PPR Vaccine', ruleQuery: 'ppr vaccine', maxDistance: 2 },
  { keyword: 'fmd vaccine', displayName: 'FMD Vaccine', ruleQuery: 'fmd vaccine', maxDistance: 2 },
];

const PACKAGING_NOISE_WORDS = new Set([
  'mfg',
  'exp',
  'batch',
  'lot',
  'mrp',
  'rs',
  'net',
  'qty',
  'vol',
  'ml',
  'mg',
  'gm',
  'kg',
  'ip',
  'bp',
  'usp',
  'vet',
  'veterinary',
  'animal',
  'animals',
  'oral',
  'susp',
  'suspension',
  'solution',
  'syrup',
  'tablet',
  'tablets',
  'bolus',
  'injection',
  'inj',
  'liquid',
  'drench',
  'dose',
  'dosage',
  'directions',
  'composition',
  'each',
  'contains',
  'store',
  'cool',
  'dark',
  'dry',
  'place',
  'shake',
  'well',
  'before',
  'use',
  'keep',
  'out',
  'reach',
  'children',
  'human',
  'not',
  'for',
  'india',
  'ltd',
  'pvt',
  'care',
  'schedule',
  'warning',
  'caution',
  'goat',
  'sheep',
  'cattle',
]);

async function ensureTesseractLoaded(): Promise<TesseractGlobal | null> {
  if (typeof window === 'undefined') return null;
  if (window.Tesseract && typeof window.Tesseract.recognize === 'function') {
    return window.Tesseract;
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    `script[src="${TESSERACT_CDN_URL}"]`
  );

  if (existingScript) {
    await new Promise<void>((resolve) => {
      const check = () => {
        if (window.Tesseract) {
          resolve();
          return true;
        }
        return false;
      };
      if (check()) return;
      const onLoad = () => resolve();
      const onErr = () => resolve();
      existingScript.addEventListener('load', onLoad, { once: true });
      existingScript.addEventListener('error', onErr, { once: true });
      window.setTimeout(resolve, 4500);
    });
    if (window.Tesseract) return window.Tesseract;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    await new Promise<void>((resolve) => {
      const script = document.createElement('script');
      script.src = TESSERACT_CDN_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => resolve();
      document.head.appendChild(script);
      window.setTimeout(resolve, 6000);
    });
  }

  return window.Tesseract ?? null;
}

function computeOtsuThreshold(histogram: Uint32Array, totalPixels: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i++) {
    sum += i * histogram[i];
  }

  let sumB = 0;
  let weightB = 0;
  let maxVariance = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    weightB += histogram[t];
    if (weightB === 0) continue;
    const weightF = totalPixels - weightB;
    if (weightF === 0) break;

    sumB += t * histogram[t];
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;
    const diff = meanB - meanF;
    const variance = weightB * weightF * diff * diff;

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = t;
    }
  }

  return threshold;
}

async function preprocessImageForOcr(
  imageDataUrl: string
): Promise<PreprocessedImages | null> {
  if (typeof document === 'undefined') return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      const srcWidth = img.naturalWidth || img.width;
      const srcHeight = img.naturalHeight || img.height;
      if (!srcWidth || !srcHeight) {
        resolve(null);
        return;
      }

      // Upscale minimum width to 1000px for crisp OCR glyph separation, capped at 2000px
      const scale = srcWidth < 1000 ? 1000 / srcWidth : 1;
      let targetWidth = Math.round(srcWidth * scale);
      let targetHeight = Math.round(srcHeight * scale);
      const maxEdge = 2000;
      if (targetWidth > maxEdge || targetHeight > maxEdge) {
        const downscale = maxEdge / Math.max(targetWidth, targetHeight);
        targetWidth = Math.max(1000, Math.round(targetWidth * downscale));
        targetHeight = Math.round(targetHeight * downscale);
      }

      const grayCanvas = document.createElement('canvas');
      grayCanvas.width = targetWidth;
      grayCanvas.height = targetHeight;
      const grayCtx = grayCanvas.getContext('2d', { willReadFrequently: true });
      if (!grayCtx) {
        resolve(null);
        return;
      }

      grayCtx.imageSmoothingEnabled = true;
      grayCtx.imageSmoothingQuality = 'high';
      grayCtx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const imgData = grayCtx.getImageData(0, 0, targetWidth, targetHeight);
      const pixels = imgData.data;
      const totalPixels = targetWidth * targetHeight;
      const rawGray = new Uint8Array(totalPixels);
      const rawHist = new Uint32Array(256);

      // Blend max-channel + perceptual luminance so dark red/maroon labels separate sharply from black text
      for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const maxCh = Math.max(r, g, b);
        const blended = Math.min(255, Math.round(0.45 * maxCh + 0.55 * lum));
        rawGray[p] = blended;
        rawHist[blended] += 1;
      }

      // Find 2nd and 98th percentiles for robust contrast stretching
      let cumulative = 0;
      let pLow = 0;
      let pHigh = 255;
      const lowTarget = totalPixels * 0.02;
      const highTarget = totalPixels * 0.98;

      for (let i = 0; i < 256; i++) {
        cumulative += rawHist[i];
        if (cumulative >= lowTarget) {
          pLow = i;
          break;
        }
      }

      cumulative = 0;
      for (let i = 255; i >= 0; i--) {
        cumulative += rawHist[i];
        if (cumulative >= totalPixels - highTarget) {
          pHigh = i;
          break;
        }
      }

      const span = Math.max(24, pHigh - pLow);
      const stretched = new Uint8Array(totalPixels);
      const stretchedHist = new Uint32Array(256);

      for (let p = 0; p < totalPixels; p++) {
        const norm = Math.max(
          0,
          Math.min(255, Math.round(((rawGray[p] - pLow) * 255) / span))
        );
        stretched[p] = norm;
        stretchedHist[norm] += 1;
        const idx = p * 4;
        pixels[idx] = norm;
        pixels[idx + 1] = norm;
        pixels[idx + 2] = norm;
        pixels[idx + 3] = 255;
      }

      grayCtx.putImageData(imgData, 0, 0);
      const grayscaleDataUrl = grayCanvas.toDataURL('image/png');

      // Apply Otsu high-contrast thresholding to black-on-white
      const threshold = computeOtsuThreshold(stretchedHist, totalPixels);
      let darkCount = 0;
      for (let p = 0; p < totalPixels; p++) {
        if (stretched[p] < threshold) darkCount += 1;
      }

      // Auto-invert if light text sits on a dark bottle (>68% dark area)
      const invertToBlackOnWhite = darkCount / totalPixels > 0.68;

      for (let p = 0; p < totalPixels; p++) {
        const isBelow = stretched[p] < threshold;
        const bin = invertToBlackOnWhite
          ? isBelow
            ? 255
            : 0
          : isBelow
            ? 0
            : 255;
        const idx = p * 4;
        pixels[idx] = bin;
        pixels[idx + 1] = bin;
        pixels[idx + 2] = bin;
        pixels[idx + 3] = 255;
      }

      grayCtx.putImageData(imgData, 0, 0);
      const thresholdedDataUrl = grayCanvas.toDataURL('image/png');

      resolve({
        thresholdedDataUrl,
        grayscaleDataUrl,
      });
    };
    img.src = imageDataUrl;
  });
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a[i - 1];
    for (let j = 1; j <= n; j++) {
      const cost = ca === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost
      );
    }
    const swap = prev;
    prev = curr;
    curr = swap;
  }

  return prev[n];
}

function normalizeOcrVariants(token: string): string[] {
  const base = token.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!base) return [];
  const lVariant = base.replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's');
  const iVariant = base.replace(/0/g, 'o').replace(/1/g, 'i').replace(/5/g, 's');
  return Array.from(new Set([base, lVariant, iVariant])).filter(
    (v) => v.length >= 3
  );
}

function isPlausibleLabelWord(word: string): boolean {
  const letters = word.replace(/[^A-Za-z]/g, '');
  if (letters.length < 4) return false;
  if (PACKAGING_NOISE_WORDS.has(letters.toLowerCase())) return false;
  // Require at least one vowel so consonant soup like "xkqtz" is discarded
  if (!/[aeiouy]/i.test(letters)) return false;
  // Reject repeated single-letter artifacts like "aaaa" or "iiii"
  if (/^(.)\1+$/i.test(letters)) return false;
  return true;
}

function isMeaningfulCandidateLine(line: string): boolean {
  const tokens = line
    .split(/\s+/)
    .map((t) => t.replace(/[^A-Za-z]/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return false;

  const meaningfulTokens = tokens.filter((t) => isPlausibleLabelWord(t));
  if (meaningfulTokens.length === 0) return false;

  const totalLetters = tokens.join('').length;
  if (totalLetters < 5) return false;

  // Reject lines dominated by short 1-3 letter gibberish fragments (e.g., "oe ree")
  const shortFragments = tokens.filter((t) => t.length <= 3).length;
  if (shortFragments > meaningfulTokens.length + 1) return false;

  return true;
}

function extractBestLabelCandidate(
  rawText: string,
  vetRules: VetMemoryRule[],
  knownMedicineNames: string[]
): { detectedMedicineName: string; matchedRule: VetMemoryRule | null } {
  const normalized = rawText.replace(/\r/g, '\n');
  const lines = normalized
    .split('\n')
    .map((l) => l.replace(/[^A-Za-z0-9\s.+/-]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 4);

  const rawWords = normalized
    .split(/[\s,;/|()[\]-]+/)
    .map((w) => w.replace(/[^A-Za-z0-9]/g, '').trim())
    .filter((w) => w.length >= 3);

  const bigrams: string[] = [];
  for (let i = 0; i < rawWords.length - 1; i++) {
    bigrams.push(`${rawWords[i]} ${rawWords[i + 1]}`);
  }

  const allNormalizedTokens = Array.from(
    new Set(rawWords.flatMap((w) => normalizeOcrVariants(w)))
  );
  const allNormalizedPhrases = Array.from(
    new Set([
      ...bigrams.map((p) => p.toLowerCase()),
      ...lines.map((l) => l.toLowerCase()),
    ])
  );

  // 1. Exact / substring match against curated veterinary generic + brand dictionary
  for (const entry of COMMON_VET_KEYWORDS) {
    if (entry.keyword.includes(' ')) {
      if (allNormalizedPhrases.some((p) => p.includes(entry.keyword))) {
        return {
          detectedMedicineName: entry.displayName,
          matchedRule: matchVetMemory(entry.ruleQuery, vetRules),
        };
      }
    } else if (
      allNormalizedTokens.some(
        (tok) =>
          tok === entry.keyword ||
          (entry.keyword.length >= 5 && tok.includes(entry.keyword)) ||
          (tok.length >= 5 && entry.keyword.includes(tok))
      )
    ) {
      return {
        detectedMedicineName: entry.displayName,
        matchedRule: matchVetMemory(entry.ruleQuery, vetRules),
      };
    }
  }

  // 2. Fuzzy Levenshtein cross-match against curated veterinary dictionary (e.g., Alb0mar / Albonar -> Albendazole (Albomar))
  let bestKeywordMatch: {
    entry: VetKeywordEntry;
    score: number;
  } | null = null;

  for (const entry of COMMON_VET_KEYWORDS) {
    const candidates = entry.keyword.includes(' ')
      ? allNormalizedPhrases
      : allNormalizedTokens;
    for (const candidate of candidates) {
      if (Math.abs(candidate.length - entry.keyword.length) > entry.maxDistance) {
        continue;
      }
      const dist = levenshteinDistance(candidate, entry.keyword);
      if (dist <= entry.maxDistance) {
        const score = entry.keyword.length * 10 - dist * 12;
        if (!bestKeywordMatch || score > bestKeywordMatch.score) {
          bestKeywordMatch = { entry, score };
        }
      }
    }
  }

  if (bestKeywordMatch) {
    const { entry } = bestKeywordMatch;
    return {
      detectedMedicineName: entry.displayName,
      matchedRule: matchVetMemory(entry.ruleQuery, vetRules),
    };
  }

  // 3. Cross-match against user's custom + synced vetMemory rules (exact + fuzzy)
  for (const candidate of [...lines, ...bigrams, ...allNormalizedTokens]) {
    if (candidate.length < 4 && !/^(ppr|fmd|et)$/i.test(candidate)) continue;
    const rule = matchVetMemory(candidate, vetRules);
    if (rule) {
      return {
        detectedMedicineName: rule.medicineName,
        matchedRule: rule,
      };
    }
  }

  let bestRuleMatch: { rule: VetMemoryRule; score: number } | null = null;
  for (const rule of vetRules) {
    const ruleKeywords = [
      rule.medicineName.replace(/\s*\([^)]*\)/g, '').trim(),
      ...rule.aliases,
    ]
      .map((s) => s.toLowerCase().trim())
      .filter((s) => s.length >= 5);

    for (const kw of ruleKeywords) {
      const allowedDist = kw.length >= 9 ? 2 : 1;
      const candidates = kw.includes(' ') ? allNormalizedPhrases : allNormalizedTokens;
      for (const candidate of candidates) {
        if (Math.abs(candidate.length - kw.length) > allowedDist) continue;
        const dist = levenshteinDistance(candidate, kw);
        if (dist <= allowedDist) {
          const score = kw.length * 10 - dist * 12;
          if (!bestRuleMatch || score > bestRuleMatch.score) {
            bestRuleMatch = { rule, score };
          }
        }
      }
    }
  }

  if (bestRuleMatch) {
    return {
      detectedMedicineName: bestRuleMatch.rule.medicineName,
      matchedRule: bestRuleMatch.rule,
    };
  }

  // 4. Match previously logged herd medicine names
  const lowerFull = normalized.toLowerCase();
  for (const known of knownMedicineNames) {
    const cleanKnown = known.trim();
    if (cleanKnown.length >= 4 && lowerFull.includes(cleanKnown.toLowerCase())) {
      return {
        detectedMedicineName: cleanKnown,
        matchedRule: matchVetMemory(cleanKnown, vetRules),
      };
    }
  }

  // 5. Fallback only to genuinely clean, plausible label lines (strictly filtering noise fragments like "oe ree")
  const meaningfulLines = lines.filter((line) => isMeaningfulCandidateLine(line));
  const bestLine =
    meaningfulLines.find((l) => l.length >= 5 && l.length <= 36) ||
    meaningfulLines[0] ||
    '';

  return {
    detectedMedicineName: bestLine,
    matchedRule: null,
  };
}

export async function scanMedicinePhotoOcr(
  imageDataUrl: string,
  vetRules: VetMemoryRule[],
  knownMedicineNames: string[],
  onProgress?: (progressPct: number, statusText: string) => void
): Promise<MedicineOcrResult> {
  onProgress?.(8, 'Enhancing bottle label contrast...');

  const [tesseract, preprocessed] = await Promise.all([
    ensureTesseractLoaded(),
    preprocessImageForOcr(imageDataUrl),
  ]);

  if (!tesseract) {
    return {
      rawText: '',
      detectedMedicineName: '',
      matchedRule: null,
      offlineUnavailable: true,
    };
  }

  const primaryImage = preprocessed?.thresholdedDataUrl ?? imageDataUrl;
  const fallbackImage = preprocessed?.grayscaleDataUrl ?? null;

  try {
    const primaryResult = await tesseract.recognize(primaryImage, 'eng', {
      logger: (msg) => {
        if (typeof msg.progress === 'number') {
          const pct = Math.max(15, Math.min(96, Math.round(msg.progress * 100)));
          onProgress?.(pct, `Scanning medicine label... ${pct}%`);
        }
      },
    });

    const primaryText = (primaryResult?.data?.text ?? '').trim();
    let bestExtraction = extractBestLabelCandidate(
      primaryText,
      vetRules,
      knownMedicineNames
    );
    let combinedRawText = primaryText;

    // If high-contrast binary image yielded no veterinary match, run a quick contrast-stretched grayscale rescue pass
    if (!bestExtraction.matchedRule && !bestExtraction.detectedMedicineName && fallbackImage) {
      onProgress?.(92, 'Re-checking label contrast...');
      const secondaryResult = await tesseract.recognize(fallbackImage, 'eng');
      const secondaryText = (secondaryResult?.data?.text ?? '').trim();
      if (secondaryText) {
        const secondaryExtraction = extractBestLabelCandidate(
          secondaryText,
          vetRules,
          knownMedicineNames
        );
        if (
          secondaryExtraction.matchedRule ||
          secondaryExtraction.detectedMedicineName
        ) {
          bestExtraction = secondaryExtraction;
        }
        combinedRawText = [primaryText, secondaryText].filter(Boolean).join('\n');
      }
    }

    return {
      rawText: combinedRawText,
      detectedMedicineName: bestExtraction.detectedMedicineName,
      matchedRule: bestExtraction.matchedRule,
    };
  } catch {
    return {
      rawText: '',
      detectedMedicineName: '',
      matchedRule: null,
    };
  }
}
