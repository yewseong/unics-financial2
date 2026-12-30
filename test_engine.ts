import { Inputs, simulate } from './src/engine.ts';

export const BASE_INPUTS: Inputs = {
  // Prices
  basicFee: 160,
  advancedFee: 220,
  specialistFee: 320,
  assessmentFee: 200,
  basicSharePct: 50,
  advancedSharePct: 40,
  adminChargePct: 25,
  minNursePay: 110,
  bookingFeeOnTop: false,
  chargeOnConsumables: false,

  // Doctor visits
  doctorSharePct: 5,
  doctorFee: 400,
  doctorChargePct: 20,
  minDoctorPay: 250,

  // Demand
  startPatients: 15,
  growthPct: 8,
  maxPatients: 200,
  visitsPerPatient: 12,
  visitsPerMonth: 10,
  officeHoursPct: 60,
  marketingPerPatient: 120,
  lateCancelPct: 4,

  // Full-time providers (not doctors)
  ftStart: 4,
  ftJoining: 1,
  ftLeavingPct: 3,
  ftVisits: 80,
  ftIncome: 4000,
  ftSalaried: false,
  travelPay: 20,

  // Part-time providers, after work hours
  ptStart: 10,
  ptJoining: 2,
  ptLeavingPct: 3,
  ptVisits: 16,

  docStart: 2,
  docJoining: 0.5,
  docLeavingPct: 3,
  docVisits: 10,
  onboardingCost: 150,

  // Products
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

  // People and office
  teamY1: 5000,
  teamY2: 8000,
  teamY3: 15000,
  teamY4: 20000,
  teamY5: 25000,
  visitsPerHire: 500,
  hirePay: 3500,
  firstHireMonth: 25,
  employerPct: 15,
  officeRent: 3500,
  officeSetup: 15000,
  officeStartMonth: 25,
  otherRunning: 2000,

  // Hosting
  useCloudflare: false,
  usdRate: 4.16,
  mbPerVisit: 10,
  otherSoftwareUsd: 50,

  // Launch and funding
  penTest: 35000,
  build: 180000,
  legal: 50000,
  preLaunchMonths: 4,
  funding: 800000,
  requiredReturnPct: 15,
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
  ftVisits: 60,
  ptVisits: 12,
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
  ftJoining: 2,
  ptJoining: 4,
  docJoining: 1,
};

type ExpectedRow = {
  name: string;
  inputs: Inputs;
  contribution: number;
  breakEvenVisitsY3: number | null;
  firstProfitMonth: number | null;
  breakEvenMonth: number | null;
  paybackMonth: number | null;
  fundingNeeded: number;
  fiveYearCash: number;
  npv: number;
};

const testCases: ExpectedRow[] = [
  {
    name: 'Cautious',
    inputs: CAUTIOUS_INPUTS,
    contribution: 37.53,
    breakEvenVisitsY3: 5959,
    firstProfitMonth: null,
    breakEvenMonth: null,
    paybackMonth: null,
    fundingNeeded: 1671641,
    fiveYearCash: -1671641,
    npv: -1184465,
  },
  {
    name: 'Base case',
    inputs: BASE_INPUTS,
    contribution: 43.23,
    breakEvenVisitsY3: 1082,
    firstProfitMonth: 10,
    breakEvenMonth: 26,
    paybackMonth: 37,
    fundingNeeded: 323081,
    fiveYearCash: 642739,
    npv: 257653,
  },
  {
    name: 'Ambitious',
    inputs: AMBITIOUS_INPUTS,
    contribution: 43.19,
    breakEvenVisitsY3: 985,
    firstProfitMonth: 2,
    breakEvenMonth: 2,
    paybackMonth: 18,
    fundingNeeded: 293318,
    fiveYearCash: 4257881,
    npv: 2542329,
  },
  {
    name: 'Base, ftSalaried true',
    inputs: { ...BASE_INPUTS, ftSalaried: true },
    contribution: 160.32,
    breakEvenVisitsY3: 331,
    firstProfitMonth: 15,
    breakEvenMonth: 15,
    paybackMonth: 26,
    fundingNeeded: 368098,
    fiveYearCash: 5818830,
    npv: 3273078,
  },
  {
    name: 'Base, useCloudflare true',
    inputs: { ...BASE_INPUTS, useCloudflare: true },
    contribution: 43.23,
    breakEvenVisitsY3: 1050,
    firstProfitMonth: 10,
    breakEvenMonth: 26,
    paybackMonth: 36,
    fundingNeeded: 319620,
    fiveYearCash: 693749,
    npv: 289818,
  },
  {
    name: 'Base, preLaunchMonths 0',
    inputs: { ...BASE_INPUTS, preLaunchMonths: 0 },
    contribution: 43.23,
    breakEvenVisitsY3: 1082,
    firstProfitMonth: 10,
    breakEvenMonth: 26,
    paybackMonth: 36,
    fundingNeeded: 299768,
    fiveYearCash: 666052,
    npv: 300050,
  },
  {
    name: 'Base, ftJoining 0.5',
    inputs: { ...BASE_INPUTS, ftJoining: 0.5 },
    contribution: 43.38,
    breakEvenVisitsY3: 1063,
    firstProfitMonth: 10,
    breakEvenMonth: 26,
    paybackMonth: 42,
    fundingNeeded: 322481,
    fiveYearCash: 264606,
    npv: 40606,
  },
];

console.log('--- RUNNING SIMULATOR VERIFICATION TESTS ---');
let allPassed = true;

const matches = (actual: number | null, expected: number | null, tol = 1) => {
  if (actual === null && expected === null) return true;
  if (actual === null || expected === null) return false;
  return Math.abs(actual - expected) <= tol;
};

for (const tc of testCases) {
  const res = simulate(tc.inputs);
  const c = Math.round(res.unit.contribution * 100) / 100;
  const bevY3 = res.breakEvenVisits[2] === null ? null : Math.round(res.breakEvenVisits[2]);
  const fpm = res.firstProfitMonth;
  const bem = res.breakEvenMonth;
  const pbm = res.paybackMonth;
  const fn = Math.round(res.fundingNeeded);
  const fyc = Math.round(res.fiveYearCash);
  const npv = Math.round(res.npv);

  const sumNet = Math.round(res.months.reduce((acc, m) => acc + m.net, 0));
  const netMatchesCash = Math.abs(sumNet - fyc) <= 1;

  // Additional check: in every month, visits done plus visits lost equal demand
  const demandBalanced = res.months.every((m) => {
    if (m.m <= 0) return true;
    const totalVisitsLost = m.lostOfficeHours + m.lostAfterHours + m.lostDoctor;
    return Math.abs(m.visits + totalVisitsLost - m.demand) < 0.0001;
  });

  const pass =
    matches(c, tc.contribution, 0.01) &&
    matches(bevY3, tc.breakEvenVisitsY3, 1) &&
    matches(fpm, tc.firstProfitMonth, 0) &&
    matches(bem, tc.breakEvenMonth, 0) &&
    matches(pbm, tc.paybackMonth, 0) &&
    matches(fn, tc.fundingNeeded, 1) &&
    matches(fyc, tc.fiveYearCash, 1) &&
    matches(npv, tc.npv, 1) &&
    netMatchesCash &&
    demandBalanced;

  if (!pass) {
    allPassed = false;
    console.error(`FAILED: ${tc.name}`);
    console.error(`  contribution: expected ${tc.contribution}, got ${c}`);
    console.error(`  breakEvenVisits[2]: expected ${tc.breakEvenVisitsY3}, got ${bevY3}`);
    console.error(`  firstProfitMonth: expected ${tc.firstProfitMonth}, got ${fpm}`);
    console.error(`  breakEvenMonth: expected ${tc.breakEvenMonth}, got ${bem}`);
    console.error(`  paybackMonth: expected ${tc.paybackMonth}, got ${pbm}`);
    console.error(`  fundingNeeded: expected ${tc.fundingNeeded}, got ${fn}`);
    console.error(`  fiveYearCash: expected ${tc.fiveYearCash}, got ${fyc}`);
    console.error(`  npv: expected ${tc.npv}, got ${npv}`);
    console.error(`  net sum matches cash: ${netMatchesCash} (sumNet=${sumNet}, fyc=${fyc})`);
    console.error(`  demand balanced: ${demandBalanced}`);
  } else {
    console.log(`PASSED: ${tc.name}`);
    console.log(`  contribution=${c}, bevY3=${bevY3}, fpm=${fpm}, bem=${bem}, pbm=${pbm}, fn=${fn}, fyc=${fyc}, npv=${npv}, sumNetMatches=${netMatchesCash}, demandBalanced=${demandBalanced}`);
  }
}

// Check base case office and hires in months 1 to 24:
const baseRes = simulate(BASE_INPUTS);
const months1to24 = baseRes.months.filter((m) => m.m >= 1 && m.m <= 24);
const officeIsZeroM1to24 = months1to24.every((m) => m.office === 0);
const hiresIsZeroM1to24 = months1to24.every((m) => m.hires === 0);
console.log(`Base case months 1-24 office is zero: ${officeIsZeroM1to24}`);
console.log(`Base case months 1-24 hires is zero: ${hiresIsZeroM1to24}`);

if (!officeIsZeroM1to24 || !hiresIsZeroM1to24) {
  allPassed = false;
}

if (!allPassed) {
  process.exit(1);
} else {
  console.log('ALL SIMULATOR ENGINE TESTS AND INVARIANTS PASSED PERFECTLY!');
}
