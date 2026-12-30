import { Inputs } from '../engine.ts';
import { SavedScenario } from '../types.ts';
import { BASE_INPUTS } from '../constants/presets.ts';

const STORAGE_KEY_INPUTS = 'unicsmed_sim_inputs_v1';
const STORAGE_KEY_SCENARIOS = 'unicsmed_sim_saved_scenarios_v1';
const STORAGE_KEY_THEME = 'unicsmed_theme_v1';

export function loadStoredInputs(): Inputs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_INPUTS);
    if (!raw) return BASE_INPUTS;
    const parsed = JSON.parse(raw);
    return { ...BASE_INPUTS, ...parsed, feeScale: 1 };
  } catch (e) {
    console.error('Failed to load inputs from storage:', e);
    return BASE_INPUTS;
  }
}

export function saveStoredInputs(inputs: Inputs): void {
  try {
    localStorage.setItem(STORAGE_KEY_INPUTS, JSON.stringify(inputs));
  } catch (e) {
    console.error('Failed to save inputs to storage:', e);
  }
}

export function loadStoredScenarios(): SavedScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SCENARIOS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load scenarios:', e);
    return [];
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

const STORAGE_KEY_METADATA = 'unicsmed_sim_metadata_v1';
const STORAGE_KEY_ACTUALS = 'unicsmed_sim_actuals_v1';

import { AssumptionsMetadataMap, ActualMonthData } from '../types.ts';
import { DEFAULT_ASSUMPTIONS_METADATA } from '../constants/presets.ts';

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
  { month: 1, newPatients: 14, visits: 13, nurses: 15, net: -23800 },
  { month: 2, newPatients: 15, visits: 22, nurses: 16, net: -22400 },
];

export function loadStoredActuals(): ActualMonthData[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTUALS);
    if (!raw) return DEFAULT_SAMPLE_ACTUALS;
    return JSON.parse(raw);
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

