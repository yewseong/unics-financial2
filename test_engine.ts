import { Inputs, simulate } from './src/engine.ts';

export const BASE_INPUTS: Inputs = {
  basicFee: 160,
  advancedFee: 220,
  specialistFee: 320,
  assessmentFee: 200,
  basicSharePct: 50,
  advancedSharePct: 40,
  adminChargePct: 25,
  minNursePay: 110,
  startPatients: 15,
  growthPct: 8,
  maxPatients: 200,
  visitsPerPatient: 12,
  visitsPerMonth: 10,
  marketingPerPatient: 120,
  lateCancelPct: 4,
  startNurses: 15,
  nursesJoining: 3,
  nursesLeavingPct: 3,
  visitsPerNurse: 40,
  onboardingCost: 150,
  consumables: 40,
  boughtViaUnicsmedPct: 70,
  productMarginPct: 25,
  shippingPct: 8,
  gatewayPct: 1.5,
  gatewayFlat: 1,
  messaging: 1.5,
  insurance: 3,
  refundPct: 1.5,
  supportPer1000: 5000,
  team: 22000,
  cloud: 4000,
  overhead: 7000,
  penTest: 35000,
  build: 180000,
  legal: 50000,
  preLaunchMonths: 4,
  funding: 800000,
  requiredReturnPct: 15,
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

type ExpectedRow = {
  name: string;
  inputs: Inputs;
  contribution: number;
  breakEvenVisits: number | null;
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
    contribution: 31.03,
    breakEvenVisits: 6032,
    breakEvenMonth: null,
    paybackMonth: null,
    fundingNeeded: 2492529,
    fiveYearCash: -2492529,
    npv: -1836472,
  },
  {
    name: 'Base case',
    inputs: BASE_INPUTS,
    contribution: 37.03,
    breakEvenVisits: 1345,
    breakEvenMonth: 28,
    paybackMonth: null,
    fundingNeeded: 903773,
    fiveYearCash: -77104,
    npv: -350414,
  },
  {
    name: 'Ambitious',
    inputs: AMBITIOUS_INPUTS,
    contribution: 37.03,
    breakEvenVisits: 1198,
    breakEvenMonth: 15,
    paybackMonth: 28,
    fundingNeeded: 564836,
    fiveYearCash: 3621894,
    npv: 1964496,
  },
  {
    name: 'Base, adminChargePct 30',
    inputs: { ...BASE_INPUTS, adminChargePct: 30 },
    contribution: 47.03,
    breakEvenVisits: 982,
    breakEvenMonth: 24,
    paybackMonth: 45,
    fundingNeeded: 776872,
    fiveYearCash: 828424,
    npv: 203550,
  },
  {
    name: 'Base, bookingFeeOnTop true',
    inputs: { ...BASE_INPUTS, bookingFeeOnTop: true },
    contribution: 85.53,
    breakEvenVisits: 481,
    breakEvenMonth: 14,
    paybackMonth: 30,
    fundingNeeded: 525629,
    fiveYearCash: 4314707,
    npv: 2336310,
  },
];

console.log('--- RUNNING SIMULATOR VERIFICATION TESTS ---');
let allPassed = true;

for (const tc of testCases) {
  const res = simulate(tc.inputs);
  const c = Math.round(res.unit.contribution * 100) / 100;
  const bev = res.breakEvenVisits === null ? null : Math.round(res.breakEvenVisits);
  const bem = res.breakEvenMonth;
  const pbm = res.paybackMonth;
  const fn = Math.round(res.fundingNeeded);
  const fyc = Math.round(res.fiveYearCash);
  const npv = Math.round(res.npv);

  const sumNet = Math.round(res.months.reduce((acc, m) => acc + m.net, 0));
  const netMatchesCash = Math.abs(sumNet - fyc) <= 1;

  const matches = (actual: number | null, expected: number | null, tol = 1) => {
    if (actual === null && expected === null) return true;
    if (actual === null || expected === null) return false;
    return Math.abs(actual - expected) <= tol;
  };

  const pass =
    matches(c, tc.contribution, 0.05) &&
    matches(bev, tc.breakEvenVisits, 1) &&
    matches(bem, tc.breakEvenMonth, 0) &&
    matches(pbm, tc.paybackMonth, 0) &&
    matches(fn, tc.fundingNeeded, 1) &&
    matches(fyc, tc.fiveYearCash, 1) &&
    matches(npv, tc.npv, 1) &&
    netMatchesCash;

  if (!pass) {
    allPassed = false;
    console.error(`FAILED: ${tc.name}`);
    console.error(`  contribution: expected ${tc.contribution}, got ${c}`);
    console.error(`  breakEvenVisits: expected ${tc.breakEvenVisits}, got ${bev}`);
    console.error(`  breakEvenMonth: expected ${tc.breakEvenMonth}, got ${bem}`);
    console.error(`  paybackMonth: expected ${tc.paybackMonth}, got ${pbm}`);
    console.error(`  fundingNeeded: expected ${tc.fundingNeeded}, got ${fn}`);
    console.error(`  fiveYearCash: expected ${tc.fiveYearCash}, got ${fyc}`);
    console.error(`  npv: expected ${tc.npv}, got ${npv}`);
    console.error(`  net sum matches cash: ${netMatchesCash} (sumNet=${sumNet}, fyc=${fyc})`);
  } else {
    console.log(`PASSED: ${tc.name}`);
    console.log(`  contribution=${c}, bev=${bev}, bem=${bem}, pbm=${pbm}, fn=${fn}, fyc=${fyc}, npv=${npv}, sumNetMatches=${netMatchesCash}`);
  }
}

if (!allPassed) {
  process.exit(1);
} else {
  console.log('ALL SIMULATOR ENGINE TESTS PASSED PERFECTLY!');
}
