import type { VetMemoryRule, VetMemoryState } from '../types';

const VET_MEMORY_STORAGE_KEY = 'smart_goat_care_vet_memory_v1';

export const DEFAULT_VET_MEMORY_RULES: VetMemoryRule[] = [
  {
    id: 'vet-albendazole',
    medicineName: 'Albendazole (Dewormer)',
    aliases: [
      'albendazole',
      'albomar',
      'albamar',
      'albendazol',
      'alben',
      'valbazen',
      'zentel',
      'deworm',
      'dewormer',
      'worm',
    ],
    category: 'dewormer',
    repeatIntervalDays: 90,
    dosageFrequency: 'Single oral drench (7.5–10 mg/kg BW)',
    pregnancySafety: 'Avoid in 1st trimester (first 45 days); prefer Fenbendazole if pregnant',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 7,
    source: 'ICAR / TANUVAS',
  },
  {
    id: 'vet-fenbendazole',
    medicineName: 'Fenbendazole (Safe Dewormer)',
    aliases: [
      'fenbendazole',
      'fenbendazol',
      'panacur',
      'fentas',
      'fenbez',
      'safeguard',
      'safe dewormer',
    ],
    category: 'dewormer',
    repeatIntervalDays: 90,
    dosageFrequency: 'Single oral dose (5–7.5 mg/kg BW)',
    pregnancySafety: 'Safe during pregnancy (TANUVAS protocol)',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 7,
    source: 'ICAR / TANUVAS',
  },
  {
    id: 'vet-ivermectin',
    medicineName: 'Ivermectin (Parasite & Mange)',
    aliases: [
      'ivermectin',
      'ivermec',
      'neomec',
      'hitek',
      'ivomec',
      'ivermectol',
      'ticks',
      'mites',
      'mange',
    ],
    category: 'dewormer',
    repeatIntervalDays: 60,
    dosageFrequency: '0.2 mg/kg SC or oral (repeat 14d for mites/mange)',
    pregnancySafety: 'Safe in pregnancy at recommended veterinary dosage',
    nextFollowUpMedicine: 'Vitamin B-Complex / Liver Tonic',
    nextFollowUpDays: 7,
    source: 'ICAR / TANUVAS',
  },
  {
    id: 'vet-ppr',
    medicineName: 'PPR Vaccine',
    aliases: ['ppr', 'ppr vaccine', 'raksha ppr', 'peste des petits'],
    category: 'vaccine',
    repeatIntervalDays: 365,
    dosageFrequency: '1 ml subcutaneous annually (kids at 3–4 months)',
    pregnancySafety: 'Avoid in final 3–4 weeks of pregnancy',
    nextFollowUpMedicine: 'Enterotoxaemia (ET) Vaccine',
    nextFollowUpDays: 21,
    source: 'DAHD / TANUVAS',
  },
  {
    id: 'vet-et',
    medicineName: 'Enterotoxaemia (ET) Vaccine',
    aliases: ['et vaccine', 'enterotoxaemia', 'clostridial', 'et'],
    category: 'vaccine',
    repeatIntervalDays: 180,
    dosageFrequency: '2 ml SC (booster at 14–21d, then every 6 months)',
    pregnancySafety: 'Safe 4 weeks pre-kidding; boosts colostrum immunity',
    nextFollowUpMedicine: 'FMD Vaccine',
    nextFollowUpDays: 30,
    source: 'ICAR / DAHD',
  },
  {
    id: 'vet-fmd',
    medicineName: 'FMD Vaccine',
    aliases: ['fmd', 'fmd vaccine', 'foot and mouth'],
    category: 'vaccine',
    repeatIntervalDays: 180,
    dosageFrequency: '1 ml SC twice yearly before monsoon',
    pregnancySafety: 'Safe with gentle handling; avoid stress in late gestation',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 14,
    source: 'DAHD India',
  },
  {
    id: 'vet-oxytetracycline',
    medicineName: 'Oxytetracycline (Antibiotic)',
    aliases: [
      'oxytetracycline',
      'oxytetra',
      'terramycin',
      'steclin',
      'oxy',
      'antibiotic',
    ],
    category: 'antibiotic',
    repeatIntervalDays: 3,
    dosageFrequency: '5–10 mg/kg IM once daily for 3–5 days',
    pregnancySafety: 'Use only on veterinary advice in late pregnancy',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 3,
    source: 'TANUVAS',
  },
  {
    id: 'vet-enrofloxacin',
    medicineName: 'Enrofloxacin (Antibiotic)',
    aliases: [
      'enrofloxacin',
      'enroflox',
      'baytril',
      'fortivir',
      'enrocin',
      'respiratory antibiotic',
    ],
    category: 'antibiotic',
    repeatIntervalDays: 5,
    dosageFrequency: '2.5–5 mg/kg IM once daily for 3–5 days',
    pregnancySafety: 'Consult veterinarian in pregnant does and young kids',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 5,
    source: 'TANUVAS / ICAR',
  },
  {
    id: 'vet-fever-paracetamol',
    medicineName: 'Meloxicam + Paracetamol (Fever Care)',
    aliases: [
      'meloxicam',
      'paracetamol',
      'melonex',
      'melosafe',
      'fever',
      'pain relief',
    ],
    category: 'antipyretic',
    repeatIntervalDays: 3,
    dosageFrequency: '0.5 mg/kg IM/oral once daily for 2–3 days',
    pregnancySafety: 'Short course only under vet supervision',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 3,
    source: 'ICAR / TANUVAS',
  },
  {
    id: 'vet-calcium',
    medicineName: 'Calcium & Vitamin D3',
    aliases: [
      'calcium',
      'ostovet',
      'calcimust',
      'calgophos',
      'milk fever',
      'vitamin d3',
    ],
    category: 'mineral',
    repeatIntervalDays: 30,
    dosageFrequency: '10–15 ml oral daily for 10 days/month',
    pregnancySafety: 'Safe & supportive in late pregnancy and lactation',
    nextFollowUpMedicine: 'Liver & Mineral Tonic',
    nextFollowUpDays: 20,
    source: 'ICAR / TANUVAS',
  },
  {
    id: 'vet-mineral-tonic',
    medicineName: 'Liver & Mineral Tonic',
    aliases: [
      'liver tonic',
      'mineral tonic',
      'mineral mixture',
      'mineral',
      'tonic',
      'liv52',
      'liv 52',
      'brotone',
      'agrimin',
      'mineral supplement',
      'liver',
    ],
    category: 'mineral',
    repeatIntervalDays: 30,
    dosageFrequency: '5–10 g powder or 10 ml oral tonic daily',
    pregnancySafety: '100% safe throughout pregnancy and kidding',
    nextFollowUpMedicine: 'Albendazole (Dewormer)',
    nextFollowUpDays: 60,
    source: 'TANUVAS / NDDB',
  },
];

function stripNonEnglishText(value: string): string {
  return value
    .replace(/\s*\([^)]*[\u0B80-\u0BFF]+[^)]*\)/g, '')
    .replace(/[\u0B80-\u0BFF]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function loadVetMemory(): VetMemoryState {
  const defaultMap = new Map(DEFAULT_VET_MEMORY_RULES.map((r) => [r.id, r]));
  try {
    const raw = localStorage.getItem(VET_MEMORY_STORAGE_KEY);
    if (!raw) {
      const initial: VetMemoryState = {
        rules: DEFAULT_VET_MEMORY_RULES,
        lastAutoSyncStatus: 'Master Protocol Ready (TANUVAS / ICAR)',
      };
      localStorage.setItem(VET_MEMORY_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<VetMemoryState>;
    if (!parsed || !Array.isArray(parsed.rules)) {
      return {
        rules: DEFAULT_VET_MEMORY_RULES,
        lastAutoSyncStatus: 'Master Protocol Ready (TANUVAS / ICAR)',
      };
    }

    // Normalize built-in rules to pure English and strip any legacy non-English characters
    const normalizedRules: VetMemoryRule[] = parsed.rules.map((rule) => {
      const builtin = defaultMap.get(rule.id);
      if (builtin) {
        return {
          ...builtin,
          pubChemCid: rule.pubChemCid ?? builtin.pubChemCid,
          source: rule.source || builtin.source,
        };
      }
      return {
        ...rule,
        medicineName: stripNonEnglishText(rule.medicineName) || rule.medicineName,
        aliases: rule.aliases
          .map((a) => stripNonEnglishText(a))
          .filter(Boolean),
        nextFollowUpMedicine: rule.nextFollowUpMedicine
          ? stripNonEnglishText(rule.nextFollowUpMedicine) || undefined
          : undefined,
      };
    });

    const existingIds = new Set(normalizedRules.map((r) => r.id));
    const missingDefaults = DEFAULT_VET_MEMORY_RULES.filter(
      (d) => !existingIds.has(d.id)
    );
    const mergedState: VetMemoryState = {
      rules: [...normalizedRules, ...missingDefaults],
      lastSyncedISO: parsed.lastSyncedISO,
      lastSyncSource: parsed.lastSyncSource,
      lastAutoSyncStatus:
        parsed.lastAutoSyncStatus || 'Master Protocol Ready (TANUVAS / ICAR)',
    };
    localStorage.setItem(VET_MEMORY_STORAGE_KEY, JSON.stringify(mergedState));
    return mergedState;
  } catch {
    return {
      rules: DEFAULT_VET_MEMORY_RULES,
      lastAutoSyncStatus: 'Master Protocol Ready (TANUVAS / ICAR)',
    };
  }
}

export function saveVetMemory(state: VetMemoryState): void {
  try {
    localStorage.setItem(VET_MEMORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function matchVetMemory(
  medicineInput: string,
  rules: VetMemoryRule[]
): VetMemoryRule | null {
  const query = medicineInput.trim().toLowerCase();
  if (query.length < 2) return null;

  let bestRule: VetMemoryRule | null = null;
  let bestScore = 0;

  for (const rule of rules) {
    const candidates = [rule.medicineName, ...rule.aliases].map((s) =>
      s.toLowerCase()
    );
    for (const candidate of candidates) {
      if (candidate === query) {
        return rule;
      }
      if (query.includes(candidate) && candidate.length > bestScore) {
        bestScore = candidate.length;
        bestRule = rule;
      } else if (candidate.includes(query) && query.length >= 3) {
        const score = query.length * 0.8;
        if (score > bestScore) {
          bestScore = score;
          bestRule = rule;
        }
      }
    }
  }

  return bestRule;
}

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface PubChemProperty {
  CID?: number;
  Title?: string;
  MolecularFormula?: string;
  MolecularWeight?: string;
}

function inferCategoryAndInterval(name: string): {
  category: VetMemoryRule['category'];
  repeatIntervalDays: number;
} {
  const lower = name.toLowerCase();
  if (/bendazole|mectin|levamisole|closantel|praziquantel|worm|fluke/.test(lower)) {
    return { category: 'dewormer', repeatIntervalDays: 90 };
  }
  if (/vaccin|toxoid|ppr|fmd|clostrid|hs|bq|et\b/.test(lower)) {
    return { category: 'vaccine', repeatIntervalDays: 180 };
  }
  if (/cillin|cycline|mycin|floxacin|sulfa|ceftiofur|gentamicin|antibiotic/.test(lower)) {
    return { category: 'antibiotic', repeatIntervalDays: 4 };
  }
  if (/meloxicam|paracetamol|flunixin|ketoprofen|analgin|fever/.test(lower)) {
    return { category: 'antipyretic', repeatIntervalDays: 3 };
  }
  if (/vitamin|mineral|calcium|tonic|b-complex|iron|liver/.test(lower)) {
    return { category: 'mineral', repeatIntervalDays: 30 };
  }
  return { category: 'other', repeatIntervalDays: 14 };
}

export async function syncVetMemoryOnline(
  currentState: VetMemoryState,
  lookupQuery?: string
): Promise<{
  nextState: VetMemoryState;
  syncedCount: number;
  offlineFallback: boolean;
  message: string;
}> {
  const searchTerm = (lookupQuery ?? '').trim();
  const targetTerms = searchTerm
    ? [searchTerm]
    : [
        'Albendazole',
        'Fenbendazole',
        'Ivermectin',
        'Oxytetracycline',
        'Enrofloxacin',
        'Meloxicam',
      ];

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const nextOfflineState: VetMemoryState = {
      ...currentState,
      lastAutoSyncStatus: 'Offline Cache Active · ICAR / TANUVAS',
    };
    saveVetMemory(nextOfflineState);
    return {
      nextState: nextOfflineState,
      syncedCount: 0,
      offlineFallback: true,
      message: 'Offline mode: using cached ICAR / TANUVAS veterinary memory.',
    };
  }

  try {
    const fdaUrl = searchTerm
      ? `https://api.fda.gov/animalandveterinary/event.json?search=animal.species:"Goat"+AND+drug.active_ingredients.name:"${encodeURIComponent(
          searchTerm
        )}"&limit=5`
      : `https://api.fda.gov/animalandveterinary/event.json?search=animal.species:"Goat"&limit=5`;

    const pubChemRequests = targetTerms.slice(0, 6).map(async (term) => {
      const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
        term
      )}/property/Title,MolecularFormula,MolecularWeight/JSON`;
      const res = await fetchWithTimeout(url, 6500);
      if (!res.ok) return null;
      const json = (await res.json()) as {
        PropertyTable?: { Properties?: PubChemProperty[] };
      };
      const prop = json?.PropertyTable?.Properties?.[0];
      return prop ? { term, prop } : null;
    });

    const [fdaRes, ...pubChemResults] = await Promise.allSettled([
      fetchWithTimeout(fdaUrl, 6500).then((r) => (r.ok ? r.json() : null)),
      ...pubChemRequests,
    ]);

    let updatedRules = [...currentState.rules];
    let enrichedCount = 0;

    // Parse OpenFDA goat drug records
    const fdaDrugs = new Set<string>();
    if (fdaRes.status === 'fulfilled' && fdaRes.value) {
      const results =
        (
          fdaRes.value as {
            results?: Array<{
              drug?: Array<{ active_ingredients?: Array<{ name?: string }> }>;
            }>;
          }
        ).results ?? [];
      for (const item of results) {
        for (const d of item.drug ?? []) {
          for (const ing of d.active_ingredients ?? []) {
            if (ing.name) fdaDrugs.add(ing.name.trim());
          }
        }
      }
    }

    // Enrich existing rules or add newly discovered lookup term from PubChem
    for (const settled of pubChemResults) {
      if (settled.status !== 'fulfilled' || !settled.value) continue;
      const { term, prop } = settled.value;
      const cid = prop.CID ? String(prop.CID) : undefined;
      const matched = matchVetMemory(term, updatedRules);
      if (matched) {
        updatedRules = updatedRules.map((r) =>
          r.id === matched.id
            ? {
                ...r,
                pubChemCid: cid ?? r.pubChemCid,
                source: r.source.includes('PubChem')
                  ? r.source
                  : `${r.source} + PubChem`,
              }
            : r
        );
        enrichedCount += 1;
      } else if (searchTerm) {
        const inferred = inferCategoryAndInterval(prop.Title || searchTerm);
        const newRule: VetMemoryRule = {
          id: `vet-sync-${Date.now()}`,
          medicineName: prop.Title || searchTerm,
          aliases: [searchTerm.toLowerCase(), (prop.Title || '').toLowerCase()].filter(
            Boolean
          ),
          category: inferred.category,
          repeatIntervalDays: inferred.repeatIntervalDays,
          dosageFrequency: prop.MolecularFormula
            ? `Verified compound (${prop.MolecularFormula}) — follow vet label`
            : 'Follow veterinary label dosage',
          pregnancySafety: 'Consult veterinarian before use in pregnant goats',
          nextFollowUpMedicine:
            inferred.category === 'dewormer' || inferred.category === 'antibiotic'
              ? 'Liver & Mineral Tonic'
              : undefined,
          nextFollowUpDays: inferred.category === 'dewormer' ? 7 : undefined,
          source: fdaDrugs.size > 0 ? 'OpenFDA Vet + PubChem' : 'PubChem NIH',
          pubChemCid: cid,
        };
        updatedRules = [newRule, ...updatedRules];
        enrichedCount += 1;
      }
    }

    // Also tag any FDA goat drug match if returned
    if (fdaDrugs.size > 0 && enrichedCount === 0 && searchTerm) {
      const firstFda = Array.from(fdaDrugs)[0];
      const existing = matchVetMemory(firstFda, updatedRules);
      if (!existing) {
        const inferred = inferCategoryAndInterval(firstFda);
        updatedRules = [
          {
            id: `vet-fda-${Date.now()}`,
            medicineName: firstFda,
            aliases: [firstFda.toLowerCase(), searchTerm.toLowerCase()],
            category: inferred.category,
            repeatIntervalDays: inferred.repeatIntervalDays,
            dosageFrequency: 'Verify dosage with veterinary prescription',
            pregnancySafety: 'Confirm gestational safety before administration',
            nextFollowUpMedicine:
              inferred.category === 'dewormer' || inferred.category === 'antibiotic'
                ? 'Liver & Mineral Tonic'
                : undefined,
            nextFollowUpDays: inferred.category === 'dewormer' ? 7 : undefined,
            source: 'OpenFDA Animal & Vet',
          },
          ...updatedRules,
        ];
        enrichedCount += 1;
      }
    }

    if (enrichedCount === 0 && fdaDrugs.size === 0) {
      return {
        nextState: currentState,
        syncedCount: 0,
        offlineFallback: true,
        message: searchTerm
          ? `No new online entry for "${searchTerm}". Using offline ICAR / TANUVAS data.`
          : 'Could not reach OpenFDA / PubChem right now. Offline ICAR / TANUVAS memory remains active.',
      };
    }

    const nowISO = new Date().toISOString();
    const syncSourceLabel =
      fdaDrugs.size > 0 ? 'OpenFDA Vet + PubChem' : 'PubChem NIH + ICAR';
    const nextState: VetMemoryState = {
      rules: updatedRules,
      lastSyncedISO: nowISO,
      lastSyncSource: syncSourceLabel,
      lastAutoSyncStatus: `Auto-Synced · ${syncSourceLabel}`,
    };
    saveVetMemory(nextState);

    return {
      nextState,
      syncedCount: enrichedCount || fdaDrugs.size,
      offlineFallback: false,
      message: `Synced ${enrichedCount || fdaDrugs.size} verified veterinary records to offline memory.`,
    };
  } catch {
    return {
      nextState: currentState,
      syncedCount: 0,
      offlineFallback: true,
      message: 'Network unavailable — seamlessly using cached ICAR / TANUVAS memory.',
    };
  }
}

export async function runAutomaticBackgroundVetSync(
  currentState: VetMemoryState,
  options?: { lookupTerm?: string; force?: boolean }
): Promise<VetMemoryState | null> {
  const lookupTerm = (options?.lookupTerm ?? '').trim();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  // Skip repetitive startup sync if synced within last 6 hours unless forced or looking up a specific medicine
  if (!options?.force && !lookupTerm && currentState.lastSyncedISO) {
    const ageMs = Date.now() - new Date(currentState.lastSyncedISO).getTime();
    if (ageMs >= 0 && ageMs < 6 * 60 * 60 * 1000) {
      return null;
    }
  }

  if (lookupTerm) {
    // Skip if already matched in local memory or too short for drug name lookup
    const alreadyMatched = matchVetMemory(lookupTerm, currentState.rules);
    if (alreadyMatched) return null;
    if (!/[A-Za-z]{3,}/.test(lookupTerm)) return null;
  }

  const res = await syncVetMemoryOnline(currentState, lookupTerm || undefined);
  return res.offlineFallback ? null : res.nextState;
}

