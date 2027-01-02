import { Inputs } from '../engine.ts';
import { SavedScenario, AssumptionsMetadataMap, ActualMonthData } from '../types.ts';
import { BASE_INPUTS, DEFAULT_ASSUMPTIONS_METADATA, INPUT_CATEGORIES, NO_UPPER_LIMIT } from '../constants/presets.ts';

const STORAGE_KEY_INPUTS = 'unicsmed_sim_inputs_v3';
const STORAGE_KEY_OLD_INPUTS_V2 = 'unicsmed_sim_inputs_v2';
const STORAGE_KEY_OLD_INPUTS_V1 = 'unicsmed_sim_inputs_v1';

const STORAGE_KEY_SCENARIOS = 'unicsmed_sim_saved_scenarios_v3';
const STORAGE_KEY_OLD_SCENARIOS_V2 = 'unicsmed_sim_saved_scenarios_v2';
const STORAGE_KEY_OLD_SCENARIOS_V1 = 'unicsmed_sim_saved_scenarios_v1';

const STORAGE_KEY_THEME = 'unicsmed_theme_v1';
const STORAGE_KEY_METADATA = 'unicsmed_sim_metadata_v3';
const STORAGE_KEY_METADATA_CLEANED = 'unicsmed_sim_metadata_cleaned';
const STORAGE_KEY_ACTUALS = 'unicsmed_sim_actuals_v3';

const REMOVED_KEYS = [
  'startNurses',
  'nursesJoining',
  'nursesLeavingPct',
  'visitsPerNurse',
  'supportPer1000',
  'team',
  'cloud',
  'overhead',
  'marketingPerPatient',
  'startPatients',
  'growthPct',
  'ftJoining',
  'ptJoining',
  ...['chargeOnConsumables', 'commissionBase', 'tier1Pct', 'tier2Pct', 'tier3Pct', 'ftVisits', 'ptVisits', 'docVisits', 'ftSalaried', 'travelPay'],
];

// These names stay, but their meaning changed when the admin charge became a share of the booking fee
const CHANGED_KEYS = ['adminChargePct', 'doctorChargePct', 'tier2From', 'tier3From', 'freePatients', 'freeGrowthPct'];

export const MIGRATION_NOTICE_MESSAGE =
  'Updated to the new pricing rules. Please check the booking fee, admin charge, partner and provider figures.';

// Map of min/max limits for all inputs
export const INPUT_LIMITS: Partial<Record<keyof Inputs, { min: number; max: number }>> = {};
INPUT_CATEGORIES.forEach((cat) => {
  cat.fields.forEach((f) => {
    INPUT_LIMITS[f.key] = { min: f.min, max: NO_UPPER_LIMIT.includes(f.key) ? Number.MAX_SAFE_INTEGER : f.max };
  });
  cat.choices?.forEach((c) => {
    if (typeof c.base === 'number') {
      const vals = c.options.map((o) => Number(o.value));
      INPUT_LIMITS[c.key] = { min: Math.min(...vals), max: Math.max(...vals) };
    }
  });
});

/**
 * Sanitizes an arbitrary object to conform to Inputs.
 * Keeps matching keys, clamps numeric values to [min, max],
 * copies old marketingPerPatient to patientCost, applies base defaults for new keys, drops removed keys.
 * Returns { inputs, wasMigrated }.
 */
export function sanitizeInputs(raw: any): { inputs: Inputs; wasMigrated: boolean } {
  if (!raw || typeof raw !== 'object') {
    return { inputs: { ...BASE_INPUTS }, wasMigrated: false };
  }

  let wasMigrated = false;

  // Check if any removed key exists
  for (const key of REMOVED_KEYS) {
    if (key in raw) {
      wasMigrated = true;
      break;
    }
  }

  // Inputs saved under the old rules: start the changed ones from base
  if (!('subscription' in raw)) {
    raw = { ...raw };
    for (const key of CHANGED_KEYS) delete raw[key];
  }

  const clean: any = { ...BASE_INPUTS };

  // Copy old marketingPerPatient into patientCost if patientCost was not provided
  if ('marketingPerPatient' in raw && !('patientCost' in raw)) {
    if (typeof raw.marketingPerPatient === 'number' && raw.marketingPerPatient > 0) {
      clean.patientCost = raw.marketingPerPatient;
      wasMigrated = true;
    }
  }

  // Copy existing valid keys and clamp to valid range
  for (const k of Object.keys(BASE_INPUTS) as (keyof Inputs)[]) {
    if (k in raw && typeof raw[k] === typeof BASE_INPUTS[k]) {
      let val = raw[k];
      if (typeof val === 'number') {
        const lim = INPUT_LIMITS[k];
        if (lim) {
          const clamped = Math.max(lim.min, Math.min(lim.max, val));
          if (clamped !== val) {
            wasMigrated = true;
            val = clamped;
          }
        }
      }
      clean[k] = val;
    } else if (!(k in raw)) {
      wasMigrated = true;
    }
  }

  // Hidden feeScale must always be 1
  clean.feeScale = 1;

  return { inputs: clean as Inputs, wasMigrated };
}

function getStorage(): Storage | null {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return null;
}

// True when this browser has inputs from an earlier visit
export function hasStoredInputs(): boolean {
  const storage = getStorage();
  return !!storage && [STORAGE_KEY_INPUTS, STORAGE_KEY_OLD_INPUTS_V2, STORAGE_KEY_OLD_INPUTS_V1].some((k) => storage.getItem(k) !== null);
}

export function loadStoredInputs(): { inputs: Inputs; wasMigrated: boolean } {
  try {
    const storage = getStorage();
    if (!storage) return { inputs: { ...BASE_INPUTS }, wasMigrated: false };

    const rawV3 = storage.getItem(STORAGE_KEY_INPUTS);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      const { inputs, wasMigrated } = sanitizeInputs(parsed);
      return { inputs, wasMigrated };
    }

    // Check v2
    const rawV2 = storage.getItem(STORAGE_KEY_OLD_INPUTS_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const { inputs } = sanitizeInputs(parsed);
      saveStoredInputs(inputs);
      return { inputs, wasMigrated: true };
    }

    // Check v1
    const rawV1 = storage.getItem(STORAGE_KEY_OLD_INPUTS_V1);
    if (rawV1) {
      const parsed = JSON.parse(rawV1);
      const { inputs } = sanitizeInputs(parsed);
      saveStoredInputs(inputs);
      return { inputs, wasMigrated: true };
    }

    return { inputs: { ...BASE_INPUTS }, wasMigrated: false };
  } catch (e) {
    console.error('Failed to load inputs from storage:', e);
    return { inputs: { ...BASE_INPUTS }, wasMigrated: false };
  }
}

export function saveStoredInputs(inputs: Inputs): void {
  try {
    getStorage()?.setItem(STORAGE_KEY_INPUTS, JSON.stringify(inputs));
  } catch (e) {
    console.error('Failed to save inputs to storage:', e);
  }
}

export function loadStoredScenarios(): { scenarios: SavedScenario[]; wasAnyMigrated: boolean } {
  try {
    const storage = getStorage();
    if (!storage) return { scenarios: [], wasAnyMigrated: false };

    let wasAnyMigrated = false;
    let raw = storage.getItem(STORAGE_KEY_SCENARIOS);
    if (!raw) {
      raw = storage.getItem(STORAGE_KEY_OLD_SCENARIOS_V2) || storage.getItem(STORAGE_KEY_OLD_SCENARIOS_V1);
      if (raw) wasAnyMigrated = true;
    }
    if (!raw) return { scenarios: [], wasAnyMigrated: false };

    const parsed: any[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { scenarios: [], wasAnyMigrated: false };

    const scenarios: SavedScenario[] = parsed.map((item) => {
      const { inputs, wasMigrated } = sanitizeInputs(item.inputs);
      if (wasMigrated) wasAnyMigrated = true;
      return {
        id: item.id || `scenario-${Date.now()}-${Math.random()}`,
        name: item.name || 'Untitled Scenario',
        timestamp: item.timestamp || Date.now(),
        inputs,
        metadata: item.metadata,
        actuals: item.actuals,
      };
    });

    if (wasAnyMigrated) {
      saveStoredScenarios(scenarios);
    }

    return { scenarios, wasAnyMigrated };
  } catch (e) {
    console.error('Failed to load scenarios:', e);
    return { scenarios: [], wasAnyMigrated: false };
  }
}

export function saveStoredScenarios(scenarios: SavedScenario[]): void {
  try {
    getStorage()?.setItem(STORAGE_KEY_SCENARIOS, JSON.stringify(scenarios));
  } catch (e) {
    console.error('Failed to save scenarios:', e);
  }
}

export function loadStoredTheme(): 'light' | 'dark' {
  try {
    const storage = getStorage();
    const raw = storage?.getItem(STORAGE_KEY_THEME);
    if (raw === 'dark' || raw === 'light') return raw;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch (e) {
    return 'light';
  }
}

export function saveStoredTheme(theme: 'light' | 'dark'): void {
  try {
    getStorage()?.setItem(STORAGE_KEY_THEME, theme);
  } catch (e) {
    console.error('Failed to save theme:', e);
  }
}

const RESETTABLE_METADATA_KEYS: (keyof Inputs)[] = [
  'basicFee',
  'bookingFee',
  'doctorFee',
  'gatewayPct',
  'gatewayFlat',
  'messaging',
  'employerPct',
  'useCloudflare',
  'usdRate',
  'otherSoftwareUsd',
];

export function filterValidAssumptionsMetadata(parsed: Record<string, any>): { metadata: AssumptionsMetadataMap; wasPruned: boolean } {
  const validKeys = Object.keys(DEFAULT_ASSUMPTIONS_METADATA) as (keyof typeof DEFAULT_ASSUMPTIONS_METADATA)[];
  const validKeySet = new Set<string>(validKeys);
  let wasPruned = false;

  if (parsed && typeof parsed === 'object') {
    for (const k of Object.keys(parsed)) {
      if (!validKeySet.has(k)) {
        wasPruned = true;
      }
    }
  }

  const result: AssumptionsMetadataMap = {};
  for (const k of validKeys) {
    if (parsed && parsed[k] && typeof parsed[k] === 'object' && parsed[k].source) {
      result[k] = parsed[k];
    } else {
      result[k] = DEFAULT_ASSUMPTIONS_METADATA[k];
    }
  }
  return { metadata: result, wasPruned };
}

export function loadStoredAssumptionsMetadata(): AssumptionsMetadataMap {
  try {
    const storage = getStorage();
    if (!storage) return DEFAULT_ASSUMPTIONS_METADATA;

    // Older versions marked some sources as quotes by mistake. Correct them once, never again, so a real quote is kept
    const alreadyCleaned = storage.getItem(STORAGE_KEY_METADATA_CLEANED) !== null;
    storage.setItem(STORAGE_KEY_METADATA_CLEANED, '1');

    const raw = storage.getItem(STORAGE_KEY_METADATA);
    if (!raw) return DEFAULT_ASSUMPTIONS_METADATA;
    const parsed = JSON.parse(raw);
    let modified = false;

    for (const key of RESETTABLE_METADATA_KEYS) {
      if (!alreadyCleaned && parsed[key]) {
        // If it was defaulted to 'Quote received' or 'Pilot result' without user customization of note
        if (
          (parsed[key].source === 'Quote received' || parsed[key].source === 'Pilot result') &&
          (!parsed[key].note || parsed[key].note === DEFAULT_ASSUMPTIONS_METADATA[key]?.note)
        ) {
          parsed[key].source = 'Estimate';
          modified = true;
        }
      }
    }

    const { metadata: filtered, wasPruned } = filterValidAssumptionsMetadata(parsed);
    if (modified || wasPruned) {
      saveStoredAssumptionsMetadata(filtered);
    }
    return filtered;
  } catch (e) {
    console.error('Failed to load assumptions metadata:', e);
    return DEFAULT_ASSUMPTIONS_METADATA;
  }
}

export function saveStoredAssumptionsMetadata(metadata: AssumptionsMetadataMap): void {
  try {
    getStorage()?.setItem(STORAGE_KEY_METADATA, JSON.stringify(metadata));
  } catch (e) {
    console.error('Failed to save assumptions metadata:', e);
  }
}

export function loadStoredActuals(): ActualMonthData[] {
  try {
    const storage = getStorage();
    if (!storage) return [];

    const raw = storage.getItem(STORAGE_KEY_ACTUALS);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Check if this was the hardcoded 2-month sample actuals (M1 net -23800, M2 net -22400)
      if (
        parsed.length === 2 &&
        parsed[0].month === 1 &&
        parsed[0].net === -23800 &&
        parsed[1].month === 2 &&
        parsed[1].net === -22400
      ) {
        saveStoredActuals([]);
        return [];
      }
      return parsed;
    }
    return [];
  } catch (e) {
    console.error('Failed to load actuals:', e);
    return [];
  }
}

export function saveStoredActuals(actuals: ActualMonthData[]): void {
  try {
    getStorage()?.setItem(STORAGE_KEY_ACTUALS, JSON.stringify(actuals));
  } catch (e) {
    console.error('Failed to save actuals:', e);
  }
}
