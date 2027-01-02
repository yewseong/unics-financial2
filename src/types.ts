import { Inputs, Month, simulate } from './engine.ts';

export type { Inputs, Month };

export type SimulationResult = ReturnType<typeof simulate>;

export type ScenarioPreset = {
  id: string;
  name: string;
  description: string;
  inputs: Inputs;
};

export type SavedScenario = {
  id: string;
  name: string;
  note?: string;
  timestamp: number;
  inputs: Inputs;
  metadata?: AssumptionsMetadataMap;
  actuals?: ActualMonthData[];
};

export type InputFieldDef = {
  key: keyof Inputs;
  label: string;
  groupTitle: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  base: number;
  helpText: string;
};

export type ChoiceOption = {
  value: boolean | number;
  label: string;
};

export type ChoiceFieldDef = {
  key: keyof Inputs;
  label: string;
  groupTitle: string;
  options: ChoiceOption[];
  base: boolean | number;
  helpText?: string;
  // Legacy compatibility helpers if referenced
  falseLabel?: string;
  trueLabel?: string;
};

export type InputCategory = {
  id: string;
  title: string;
  description: string;
  fields: InputFieldDef[];
  choices?: ChoiceFieldDef[];
};

export type ViabilityTest = {
  id: string;
  title: string;
  passed: boolean;
  actualText: string;
  targetText: string;
  explanation: string;
};

export type ProfitDriverItem = {
  key: string;
  label: string;
  direction: 'higher' | 'lower';
  currentValue: number;
  formattedCurrent: string;
  deltaCash: number;
  formattedDelta: string;
  zeroThresholdNote: string;
  isTopThree: boolean;
};

export type RiskResult = {
  count: number;
  positiveChance: number; // e.g. 21 (21 in 100)
  positiveChanceText: string;
  fundedShare: number;
  p10: number;
  median: number;
  p90: number;
  histogramBins: { min: number; max: number; count: number; isPositive: boolean }[];
};

export type AssumptionSource = 'Estimate' | 'Quote received' | 'Pilot result';

export type AssumptionMetadata = {
  source: AssumptionSource;
  note: string;
};

export type AssumptionsMetadataMap = Partial<Record<keyof Inputs, AssumptionMetadata>>;

export type ActualMonthData = {
  month: number;
  ft: number | null;
  pt: number | null;
  doctors: number | null;
  marketingSpend: number | null;
  paidPatients: number | null;
  directNurses: number | null;
  nurseAdSpend: number | null; // Spend on finding nurses (Prompt 9 Item 5)
  onboardingAndDoctorSpend?: number | null; // Onboarding and doctor recruitment
  recruitmentSpend?: number | null; // Legacy field compatibility
  partnerNurses: number | null;
  commissionPaid: number | null;
  visits: number | null;
  net: number | null;
};
