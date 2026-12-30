import { Inputs } from '../engine.ts';
import { SavedScenario, AssumptionsMetadataMap, ActualMonthData } from '../types.ts';
import { BASE_INPUTS, DEFAULT_ASSUMPTIONS_METADATA } from '../constants/presets.ts';

const STORAGE_KEY_INPUTS = 'unicsmed_sim_inputs_v2';
const STORAGE_KEY_OLD_INPUTS = 'unicsmed_sim_inputs_v1';
const STORAGE_KEY_SCENARIOS = 'unicsmed_sim_saved_scenarios_v2';
const STORAGE_KEY_OLD_SCENARIOS = 'unicsmed_sim_saved_scenarios_v1';
const STORAGE_KEY_THEME = 'unicsmed_theme_v1';
const STORAGE_KEY_METADATA = 'unicsmed_sim_metadata_v2';
const STORAGE_KEY_ACTUALS = 'unicsmed_sim_actuals_v2';
const STORAGE_KEY_OLD_ACTUALS = 'unicsmed_sim_actuals_v1';

const REMOVED_KEYS = [
  'startNurses',
  'nursesJoining',
  'nursesLeavingPct',
  'visitsPerNurse',
  'supportPer1000',
  'team',
  'cloud',
  'overhead',
];

export const MIGRATION_NOTICE_MESSAGE =
  'Updated to the new cost model. Please check provider, team and office figures.';

/**
 * Sanitizes an arbitrary object to conform to Inputs.
 * Keeps matching keys, applies base defaults for new keys, drops removed keys.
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

  // Check if any required key from BASE_INPUTS is missing
  const clean: any = { ...BASE_INPUTS };
  for (const k of Object.keys(BASE_INPUTS) as (keyof Inputs)[]) {
    if (k in raw && typeof raw[k] === typeof BASE_INPUTS[k]) {
      clean[k] = raw[k];
    } else if (!(k in raw)) {
      wasMigrated = true;
    }
  }

  return { inputs: clean as Inputs, wasMigrated };
}

export function loadStoredInputs(): { inputs: Inputs; wasMigrated: boolean } {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_INPUTS);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const { inputs, wasMigrated } = sanitizeInputs(parsed);
      return { inputs, wasMigrated };
    }

    // Fallback: check v1 storage
    const rawV1 = localStorage.getItem(STORAGE_KEY_OLD_INPUTS);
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
    localStorage.setItem(STORAGE_KEY_INPUTS, JSON.stringify(inputs));
  } catch (e) {
    console.error('Failed to save inputs to storage:', e);
  }
}

export function loadStoredScenarios(): { scenarios: SavedScenario[]; wasAnyMigrated: boolean } {
  try {
    let wasAnyMigrated = false;
    let raw = localStorage.getItem(STORAGE_KEY_SCENARIOS);
    if (!raw) {
      raw = localStorage.getItem(STORAGE_KEY_OLD_SCENARIOS);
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
        createdAt: item.createdAt || new Date().toISOString(),
        inputs,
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
    localStorage.setItem(STORAGE_KEY_SCENARIOS, JSON.stringify(scenarios));
  } catch (e) {
    console.error('Failed to save scenarios:', e);
  }
}

export function loadStoredTheme(): 'light' | 'dark' {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_THEME);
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
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  } catch (e) {
    console.error('Failed to save theme:', e);
  }
}

export function loadStoredAssumptionsMetadata(): AssumptionsMetadataMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_METADATA);
    if (!raw) return DEFAULT_ASSUMPTIONS_METADATA;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_ASSUMPTIONS_METADATA, ...parsed };
  } catch (e) {
    console.error('Failed to load assumptions metadata:', e);
    return DEFAULT_ASSUMPTIONS_METADATA;
  }
}

export function saveStoredAssumptionsMetadata(metadata: AssumptionsMetadataMap): void {
  try {
    localStorage.setItem(STORAGE_KEY_METADATA, JSON.stringify(metadata));
  } catch (e) {
    console.error('Failed to save assumptions metadata:', e);
  }
}

// Sample default actuals for early pilot demonstration (e.g. Month 1 and Month 2)
export const DEFAULT_SAMPLE_ACTUALS: ActualMonthData[] = [
  { month: 1, newPatients: 14, visits: 13, ft: 0, pt: 15, doctors: 0, net: -23800 },
  { month: 2, newPatients: 15, visits: 22, ft: 0, pt: 16, doctors: 0, net: -22400 },
];

export function loadStoredActuals(): ActualMonthData[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTUALS);
    if (raw) return JSON.parse(raw);

    const oldRaw = localStorage.getItem(STORAGE_KEY_OLD_ACTUALS);
    if (oldRaw) {
      const oldList = JSON.parse(oldRaw);
      if (Array.isArray(oldList)) {
        return oldList.map((item: any) => ({
          month: item.month,
          newPatients: item.newPatients,
          visits: item.visits,
          ft: item.ft ?? 0,
          pt: item.pt ?? item.nurses ?? 0,
          doctors: item.doctors ?? 0,
          net: item.net,
        }));
      }
    }

    return DEFAULT_SAMPLE_ACTUALS;
  } catch (e) {
    console.error('Failed to load actuals:', e);
    return DEFAULT_SAMPLE_ACTUALS;
  }
}

export function saveStoredActuals(actuals: ActualMonthData[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACTUALS, JSON.stringify(actuals));
  } catch (e) {
    console.error('Failed to save actuals:', e);
  }
}
