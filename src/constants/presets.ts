import { Inputs } from '../engine.ts';
import { InputCategory, ScenarioPreset, AssumptionsMetadataMap } from '../types.ts';

export const BASE_INPUTS: Inputs = {
  // Prices and admin charge
  basicFee: 160,
  advancedFee: 220,
  specialistFee: 320,
  assessmentFee: 200,
  basicSharePct: 50,
  advancedSharePct: 40,
  adminChargePct: 25,
  minNursePay: 110,

  // Patient demand
  startPatients: 15,
  growthPct: 8,
  maxPatients: 200,
  visitsPerPatient: 12,
  visitsPerMonth: 10,
  marketingPerPatient: 120,
  lateCancelPct: 4,

  // Nurse supply
  startNurses: 15,
  nursesJoining: 3,
  nursesLeavingPct: 3,
  visitsPerNurse: 40,
  onboardingCost: 150,

  // Dressings and products
  consumables: 40,
  boughtViaUnicsmedPct: 70,
  productMarginPct: 25,
  shippingPct: 8,

  // Cost of each visit
  gatewayPct: 1.5,
  gatewayFlat: 1,
  messaging: 1.5,
  insurance: 3,
  refundPct: 1.5,
  supportPer1000: 5000,

  // Running and launch costs
  team: 22000,
  cloud: 4000,
  overhead: 7000,
  penTest: 35000,
  build: 180000,
  legal: 50000,
  preLaunchMonths: 4,
  funding: 800000,
  requiredReturnPct: 15,

  // Options
  bookingFeeOnTop: false,
  chargeOnConsumables: false,
  feeScale: 1,
};

export const CAUTIOUS_INPUTS: Inputs = {
  ...BASE_INPUTS,
  adminChargePct: 22,
  startPatients: 8,
  growthPct: 5,
  maxPatients: 120,
  visitsPerPatient: 8,
  marketingPerPatient: 200,
  visitsPerNurse: 30,
  build: 250000,
  preLaunchMonths: 6,
};

export const AMBITIOUS_INPUTS: Inputs = {
  ...BASE_INPUTS,
  startPatients: 25,
  growthPct: 10,
  maxPatients: 350,
  visitsPerPatient: 14,
  marketingPerPatient: 90,
  nursesJoining: 5,
  visitsPerNurse: 45,
};

export const PRESET_SCENARIOS: ScenarioPreset[] = [
  {
    id: 'base',
    name: 'Base case',
    description: 'Realistic baseline assumptions for the pilot launch in Klang Valley.',
    inputs: BASE_INPUTS,
  },
  {
    id: 'cautious',
    name: 'Cautious',
    description: 'Slower patient growth, lower admin fee, higher build cost and longer pre-launch prep.',
    inputs: CAUTIOUS_INPUTS,
  },
  {
    id: 'ambitious',
    name: 'Ambitious',
    description: 'Rapid patient adoption, strong clinic word-of-mouth and accelerated nurse recruiting.',
    inputs: AMBITIOUS_INPUTS,
  },
];

export const INPUT_CATEGORIES: InputCategory[] = [
  {
    id: 'prices',
    title: 'Prices and admin charge',
    description: 'Visit pricing tiers, platform commission, and minimum nurse remuneration.',
    fields: [
      { key: 'basicFee', label: 'Basic Dressing fee', unit: 'RM', base: 160, min: 60, max: 400, step: 5, helpText: 'Market check: from RM150 to RM160' },
      { key: 'advancedFee', label: 'Advanced Wound Care fee', unit: 'RM', base: 220, min: 80, max: 500, step: 5, helpText: 'Assumed; spec leaves it to be set' },
      { key: 'specialistFee', label: 'Specialist (NPWT) fee', unit: 'RM', base: 320, min: 100, max: 800, step: 10, helpText: 'Assumed; confirm with clinical lead' },
      { key: 'assessmentFee', label: 'First Assessment fee', unit: 'RM', base: 200, min: 0, max: 500, step: 5, helpText: 'Assumed; required for every new patient' },
      { key: 'basicSharePct', label: 'Follow-ups at Basic tier', unit: '%', base: 50, min: 0, max: 100, step: 1, helpText: 'Share of recurring follow-up visits' },
      { key: 'advancedSharePct', label: 'Follow-ups at Advanced tier', unit: '%', base: 40, min: 0, max: 100, step: 1, helpText: 'The rest are Specialist visits' },
      { key: 'adminChargePct', label: 'Admin charge on visit fees', unit: '%', base: 25, min: 5, max: 60, step: 1, helpText: 'Open question in the spec' },
      { key: 'minNursePay', label: 'Lowest pay per visit nurses accept', unit: 'RM', base: 110, min: 40, max: 300, step: 5, helpText: 'Assumed; ask 10 nurses before launch' },
    ],
  },
  {
    id: 'demand',
    title: 'Patient demand',
    description: 'Patient acquisition trajectory, care frequency, and no-show rates.',
    fields: [
      { key: 'startPatients', label: 'New patients in month 1', unit: '', base: 15, min: 1, max: 200, step: 1, helpText: 'Assumed; the pilot will show this' },
      { key: 'growthPct', label: 'Monthly growth in new patients', unit: '%', base: 8, min: 0, max: 30, step: 0.5, helpText: 'Assumed monthly compound rate' },
      { key: 'maxPatients', label: 'Most new patients per month', unit: '', base: 200, min: 10, max: 1500, step: 10, helpText: 'Your ceiling for the launch area' },
      { key: 'visitsPerPatient', label: 'Visits per patient', unit: '', base: 12, min: 1, max: 60, step: 1, helpText: 'Assumed; includes the First Assessment' },
      { key: 'visitsPerMonth', label: 'Visits per patient per month', unit: '', base: 10, min: 1, max: 30, step: 1, helpText: 'Spec: a dressing change every 2 to 3 days' },
      { key: 'marketingPerPatient', label: 'Marketing cost per new patient', unit: 'RM', base: 120, min: 0, max: 1000, step: 10, helpText: 'Assumed; clinic referrals lower it' },
      { key: 'lateCancelPct', label: 'Late cancellations and no-shows', unit: '%', base: 4, min: 0, max: 30, step: 1, helpText: 'RM50 booking fee is forfeited' },
    ],
  },
  {
    id: 'supply',
    title: 'Nurse supply',
    description: 'Nurse recruitment, retention, capacity, and onboarding costs.',
    fields: [
      { key: 'startNurses', label: 'Active nurses at launch', unit: '', base: 15, min: 1, max: 200, step: 1, helpText: 'Spec: pilot with 10 to 20' },
      { key: 'nursesJoining', label: 'Nurses joining per month', unit: '', base: 3, min: 0, max: 50, step: 1, helpText: 'Assumed monthly net recruits' },
      { key: 'nursesLeavingPct', label: 'Nurses leaving per month', unit: '%', base: 3, min: 0, max: 20, step: 0.5, helpText: 'Assumed nurse churn rate' },
      { key: 'visitsPerNurse', label: 'Visits per nurse per month', unit: '', base: 40, min: 5, max: 150, step: 1, helpText: 'Assumed; most will be part-time' },
      { key: 'onboardingCost', label: 'Cost to onboard one nurse', unit: 'RM', base: 150, min: 0, max: 1000, step: 10, helpText: 'Selfie and ID check, review time' },
    ],
  },
  {
    id: 'products',
    title: 'Dressings and products',
    description: 'Direct sales of sterile wound dressings and medical supplies to nurses.',
    fields: [
      { key: 'consumables', label: 'Consumables billed per visit', unit: 'RM', base: 40, min: 0, max: 300, step: 5, helpText: 'Assumed average dressings bill' },
      { key: 'boughtViaUnicsmedPct', label: 'Bought through UNICSMED', unit: '%', base: 70, min: 0, max: 100, step: 5, helpText: 'Share procured from UNICSMED vs third-party' },
      { key: 'productMarginPct', label: 'Margin over dealer price', unit: '%', base: 25, min: 0, max: 60, step: 1, helpText: 'Share of the nurse price' },
      { key: 'shippingPct', label: 'Shipping and handling', unit: '%', base: 8, min: 0, max: 30, step: 1, helpText: 'Share of the nurse price' },
    ],
  },
  {
    id: 'visit_costs',
    title: 'Cost of each visit',
    description: 'Transaction fees, digital communications, insurance, and operations support.',
    fields: [
      { key: 'gatewayPct', label: 'Payment fee, percentage', unit: '%', base: 1.5, min: 0, max: 5, step: 0.1, helpText: 'Market check: wallets 1.5%' },
      { key: 'gatewayFlat', label: 'Payment fee, flat, per payment', unit: 'RM', base: 1, min: 0, max: 3, step: 0.05, helpText: 'Two payments per visit' },
      { key: 'messaging', label: 'WhatsApp, codes and maps', unit: 'RM', base: 1.5, min: 0, max: 10, step: 0.5, helpText: 'Assumed transactional comms per visit' },
      { key: 'insurance', label: 'Insurance and incident reserve', unit: 'RM', base: 3, min: 0, max: 30, step: 0.5, helpText: 'Assumed; get a broker quote' },
      { key: 'refundPct', label: 'Refunds and unpaid balances', unit: '%', base: 1.5, min: 0, max: 10, step: 0.5, helpText: 'Of the patient bill' },
      { key: 'supportPer1000', label: 'Support staff per 1,000 visits', unit: 'RM', base: 5000, min: 0, max: 20000, step: 500, helpText: 'Assumed; grows with volume' },
    ],
  },
  {
    id: 'fixed_costs',
    title: 'Running and launch costs',
    description: 'Core team salaries, cloud systems, overhead, cybersecurity, and initial capital.',
    fields: [
      { key: 'team', label: 'Core team per month', unit: 'RM', base: 22000, min: 0, max: 150000, step: 1000, helpText: 'Operations, clinical lead, 24/7 on-call, data protection' },
      { key: 'cloud', label: 'Cloud, security, software per month', unit: 'RM', base: 4000, min: 0, max: 30000, step: 500, helpText: 'Google Cloud, Cloudflare' },
      { key: 'overhead', label: 'Office, store, legal, insurance per month', unit: 'RM', base: 7000, min: 0, max: 60000, step: 500, helpText: 'Assumed operational overhead' },
      { key: 'penTest', label: 'Penetration test per year', unit: 'RM', base: 35000, min: 0, max: 150000, step: 1000, helpText: 'Spec requires one yearly; get quotes' },
      { key: 'build', label: 'Build and integration, one-off', unit: 'RM', base: 180000, min: 0, max: 1500000, step: 5000, helpText: 'Assumed; AI Studio build plus engineers' },
      { key: 'legal', label: 'Legal and licensing, one-off', unit: 'RM', base: 50000, min: 0, max: 500000, step: 5000, helpText: 'Assumed regulatory & compliance counsel' },
      { key: 'preLaunchMonths', label: 'Months before first visit', unit: '', base: 4, min: 0, max: 24, step: 1, helpText: 'Half of running costs are paid in this time' },
      { key: 'funding', label: 'Money UNICSMED can commit', unit: 'RM', base: 800000, min: 0, max: 5000000, step: 25000, helpText: 'Your capital budget decision' },
      { key: 'requiredReturnPct', label: 'Return UNICSMED requires per year', unit: '%', base: 15, min: 0, max: 40, step: 1, helpText: 'Used to discount later cash' },
    ],
  },
];

export const DEFAULT_ASSUMPTIONS_METADATA: AssumptionsMetadataMap = {
  basicFee: { source: 'Quote received', note: 'Market check: local Klang Valley nursing from RM150 to RM160' },
  advancedFee: { source: 'Estimate', note: 'Assumed tier premium for specialized dressing changes' },
  specialistFee: { source: 'Estimate', note: 'Assumed NPWT specialist fee; subject to clinical lead review' },
  assessmentFee: { source: 'Estimate', note: 'Required comprehensive initial patient assessment' },
  basicSharePct: { source: 'Estimate', note: 'Projected distribution based on typical chronic wound profiles' },
  advancedSharePct: { source: 'Estimate', note: 'Projected distribution based on diabetic ulcer severity' },
  adminChargePct: { source: 'Estimate', note: 'Target platform commission structure (25%)' },
  minNursePay: { source: 'Estimate', note: 'Estimated floor pay acceptable to freelance staff nurses' },
  startPatients: { source: 'Estimate', note: 'Pilot launch cohort in primary target zone' },
  growthPct: { source: 'Estimate', note: 'Projected monthly compound growth rate' },
  maxPatients: { source: 'Estimate', note: 'Area operating capacity ceiling' },
  visitsPerPatient: { source: 'Estimate', note: 'Average dressing change cycle (12 visits per healing cohort)' },
  visitsPerMonth: { source: 'Estimate', note: 'Clinical cadence: dressing change every 2 to 3 days' },
  marketingPerPatient: { source: 'Estimate', note: 'Blended digital acquisition and clinic referral fee' },
  lateCancelPct: { source: 'Estimate', note: 'Estimated no-show rate with RM50 forfeit fee' },
  startNurses: { source: 'Estimate', note: 'Initial nurse onboarding pilot cohort' },
  nursesJoining: { source: 'Estimate', note: 'Projected monthly recruitment pipeline' },
  nursesLeavingPct: { source: 'Estimate', note: 'Assumed annual freelance nurse turnover rate' },
  visitsPerNurse: { source: 'Estimate', note: 'Part-time nurse capacity: ~10 visits per week' },
  onboardingCost: { source: 'Estimate', note: 'Nurse credential verification and background check fee' },
  consumables: { source: 'Estimate', note: 'Average dressing material bill per visit' },
  boughtViaUnicsmedPct: { source: 'Estimate', note: 'Share of nurses purchasing supplies through UNICSMED store' },
  productMarginPct: { source: 'Estimate', note: 'Wholesale-to-retail margin on dressings' },
  shippingPct: { source: 'Estimate', note: 'Courier delivery and handling fee' },
  gatewayPct: { source: 'Quote received', note: 'Market check: payment gateway schedule (wallets 1.5%)' },
  gatewayFlat: { source: 'Quote received', note: 'Standard payment processing per-transaction charge' },
  messaging: { source: 'Quote received', note: 'Transactional WhatsApp and SMS provider rates' },
  insurance: { source: 'Estimate', note: 'Malpractice indemnity and incident reserve estimate' },
  refundPct: { source: 'Estimate', note: 'Dispute reserve allowance' },
  supportPer1000: { source: 'Estimate', note: 'Customer support and nurse dispatch scaling overhead' },
  team: { source: 'Estimate', note: 'Core operations, clinical lead, 24/7 on-call coordinator' },
  cloud: { source: 'Quote received', note: 'Google Cloud and Cloudflare architecture estimate' },
  overhead: { source: 'Estimate', note: 'Office, administrative, legal, and operational overhead' },
  penTest: { source: 'Estimate', note: 'Annual security penetration testing budget' },
  build: { source: 'Estimate', note: 'Software platform build and integration investment' },
  legal: { source: 'Estimate', note: 'Act 586, MDA, and freelance contract counsel retainer' },
  preLaunchMonths: { source: 'Estimate', note: 'Setup and regulatory preparation lead time' },
  funding: { source: 'Estimate', note: 'Capital allocation decision from UNICSMED board' },
  requiredReturnPct: { source: 'Estimate', note: 'Corporate hurdle rate of capital (15% per annum)' },
  bookingFeeOnTop: { source: 'Estimate', note: 'Booking fee credited vs charged on top policy' },
  chargeOnConsumables: { source: 'Estimate', note: 'Platform commission applied to physical products' },
  feeScale: { source: 'Estimate', note: 'Sensitivity scale factor (always 1 in baseline UI)' },
};

