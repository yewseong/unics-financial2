import { Inputs, partnerCommission, simulate, visitEconomics } from './src/engine.ts';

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
  bookingFee: 50,
  bookingFeeOnTop: false,
  chargeOnConsumables: false,

  // Doctor visits
  doctorSharePct: 5,
  doctorFee: 400,
  doctorChargePct: 20,
  minDoctorPay: 250,

  // Demand
  patientCost: 120,
  patientBudgetY1: 3000,
  patientBudgetY2: 7000,
  patientBudgetY3: 15000,
  patientBudgetY4: 20000,
  patientBudgetY5: 20000,
  freePatients: 5,
  freeGrowthPct: 5,
  maxPatients: 200,
  visitsPerPatient: 12,
  visitsPerMonth: 10,
  officeHoursPct: 60,
  lateCancelPct: 4,

  // Recruiting nurses directly
  nurseCost: 200,
  nurseBudgetEarly: 200,
  nurseBudgetLater: 400,
  ftSharePct: 25,
  doctorCost: 400,
  onboardingCost: 150,

  // Affiliate partners who recruit nurses
  affiliates: true,
  partnersStart: 3,
  partnersJoining: 0.5,
  partnersLeavingPct: 3,
  nursesPerPartner: 0.2,
  commissionBase: 0,
  tier1Pct: 10,
  tier2Pct: 15,
  tier3Pct: 20,
  tier2From: 50,
  tier3From: 150,

  // Full-time providers (not doctors)
  ftStart: 4,
  ftLeavingPct: 3,
  ftVisits: 80,
  ftIncome: 4000,
  ftSalaried: false,
  travelPay: 20,

  // Part-time providers, after work hours
  ptStart: 10,
  ptLeavingPct: 3,
  ptVisits: 16,
  docStart: 2,
  docJoining: 0.5,
  docLeavingPct: 3,
  docVisits: 10,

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
  penTest: 35000,

  // Hosting
  useCloudflare: false,
  usdRate: 4.16,
  mbPerVisit: 10,
  otherSoftwareUsd: 50,

  // Launch and funding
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
  patientCost: 200,
  freePatients: 3,
  freeGrowthPct: 3,
  maxPatients: 120,
  visitsPerPatient: 8,
  nursesPerPartner: 0.1,
  ftVisits: 60,
  ptVisits: 12,
  build: 250000,
  preLaunchMonths: 6,
};

export const AMBITIOUS_INPUTS: Inputs = {
  ...BASE_INPUTS,
  patientCost: 90,
  patientBudgetY1: 4500,
  patientBudgetY2: 10500,
  patientBudgetY3: 22500,
  patientBudgetY4: 30000,
  patientBudgetY5: 30000,
  freePatients: 10,
  freeGrowthPct: 7,
  maxPatients: 350,
  visitsPerPatient: 14,
  partnersJoining: 1,
  nursesPerPartner: 0.4,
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
    breakEvenVisitsY3: 1551,
    firstProfitMonth: null,
    breakEvenMonth: null,
    paybackMonth: null,
    fundingNeeded: 1593122,
    fiveYearCash: -1593122,
    npv: -1129900,
  },
  {
    name: 'Base case',
    inputs: BASE_INPUTS,
    contribution: 43.23,
    breakEvenVisitsY3: 1373,
    firstProfitMonth: 2,
    breakEvenMonth: 26,
    paybackMonth: 37,
    fundingNeeded: 291907,
    fiveYearCash: 524479,
    npv: 209508,
  },
  {
    name: 'Ambitious',
    inputs: AMBITIOUS_INPUTS,
    contribution: 42.73,
    breakEvenVisitsY3: 1857,
    firstProfitMonth: 1,
    breakEvenMonth: 1,
    paybackMonth: 15,
    fundingNeeded: 290713,
    fiveYearCash: 3378055,
    npv: 2019077,
  },
  {
    name: 'Base, affiliates false',
    inputs: { ...BASE_INPUTS, affiliates: false },
    contribution: 43.74,
    breakEvenVisitsY3: 1189,
    firstProfitMonth: 2,
    breakEvenMonth: 39,
    paybackMonth: null,
    fundingNeeded: 291907,
    fiveYearCash: -46974,
    npv: -132073,
  },
  {
    name: 'Base, bookingFee 30',
    inputs: { ...BASE_INPUTS, bookingFee: 30 },
    contribution: 42.82,
    breakEvenVisitsY3: 1322,
    firstProfitMonth: 2,
    breakEvenMonth: 26,
    paybackMonth: 35,
    fundingNeeded: 292028,
    fiveYearCash: 636141,
    npv: 275566,
  },
  {
    name: 'Base, bookingFee 100',
    inputs: { ...BASE_INPUTS, bookingFee: 100 },
    contribution: 44.24,
    breakEvenVisitsY3: 1519,
    firstProfitMonth: 2,
    breakEvenMonth: 26,
    paybackMonth: 42,
    fundingNeeded: 291603,
    fiveYearCash: 245321,
    npv: 44362,
  },
  {
    name: 'Base, bookingFee 0',
    inputs: { ...BASE_INPUTS, bookingFee: 0 },
    contribution: 43.26,
    breakEvenVisitsY3: 1215,
    firstProfitMonth: 2,
    breakEvenMonth: 26,
    paybackMonth: 31,
    fundingNeeded: 291897,
    fiveYearCash: 900350,
    npv: 434620,
  },
  {
    name: 'Base, commissionBase 1',
    inputs: { ...BASE_INPUTS, commissionBase: 1 },
    contribution: 43.23,
    breakEvenVisitsY3: 2238,
    firstProfitMonth: 2,
    breakEvenMonth: null,
    paybackMonth: null,
    fundingNeeded: 594432,
    fiveYearCash: -594432,
    npv: -460433,
  },
  {
    name: 'Base, patientCost 200',
    inputs: { ...BASE_INPUTS, patientCost: 200 },
    contribution: 43.23,
    breakEvenVisitsY3: 1366,
    firstProfitMonth: 19,
    breakEvenMonth: 50,
    paybackMonth: null,
    fundingNeeded: 436321,
    fiveYearCash: -375083,
    npv: -369233,
  },
  {
    name: 'Base, ftSalaried true',
    inputs: { ...BASE_INPUTS, ftSalaried: true },
    contribution: 151.94,
    breakEvenVisitsY3: 468,
    firstProfitMonth: 1,
    breakEvenMonth: 1,
    paybackMonth: 13,
    fundingNeeded: 290713,
    fiveYearCash: 6118681,
    npv: 3650380,
  },
  {
    name: 'Base, useCloudflare true',
    inputs: { ...BASE_INPUTS, useCloudflare: true },
    contribution: 43.23,
    breakEvenVisitsY3: 1355,
    firstProfitMonth: 2,
    breakEvenMonth: 26,
    paybackMonth: 36,
    fundingNeeded: 290575,
    fiveYearCash: 573167,
    npv: 240277,
  },
  {
    name: 'Base, preLaunchMonths 0',
    inputs: { ...BASE_INPUTS, preLaunchMonths: 0 },
    contribution: 43.23,
    breakEvenVisitsY3: 1373,
    firstProfitMonth: 2,
    breakEvenMonth: 26,
    paybackMonth: 35,
    fundingNeeded: 268593,
    fiveYearCash: 547792,
    npv: 250192,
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

  // In every month, visits done plus visits lost equal demand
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
    console.log(`  contribution=${c}, bevY3=${bevY3}, fpm=${fpm}, bem=${bem}, pbm=${pbm}, fn=${fn}, fyc=${fyc}, npv=${npv}`);
  }
}

// Invariant 1: Base case office and hires in months 1 to 24 are 0
const baseRes = simulate(BASE_INPUTS);
const months1to24 = baseRes.months.filter((m) => m.m >= 1 && m.m <= 24);
const officeIsZeroM1to24 = months1to24.every((m) => m.office === 0);
const hiresIsZeroM1to24 = months1to24.every((m) => m.hires === 0);
console.log(`Invariant: Base case months 1-24 office is zero: ${officeIsZeroM1to24}`);
console.log(`Invariant: Base case months 1-24 hires is zero: ${hiresIsZeroM1to24}`);
if (!officeIsZeroM1to24 || !hiresIsZeroM1to24) allPassed = false;

// Invariant 2: A bookingFee of 0 gives no forfeited fees, one payment fee per visit, and with commissionBase 0 no partner commission
const zeroBookingRes = simulate({ ...BASE_INPUTS, bookingFee: 0, commissionBase: 0 });
const zeroBookingUnit = visitEconomics({ ...BASE_INPUTS, bookingFee: 0 }, 'nurse');
const zeroForfeit = zeroBookingUnit.forfeitNet === 0;
// One payment fee means gateway = patientPays * gatewayPct / 100 + (1 + 0) * gatewayFlat
const expectedGateway = zeroBookingUnit.patientPays * BASE_INPUTS.gatewayPct / 100 + 1 * BASE_INPUTS.gatewayFlat;
const gatewayIsOnePayment = Math.abs(zeroBookingUnit.gateway - expectedGateway) < 0.001;
const zeroPartnerCommission = zeroBookingRes.months.every((m) => m.affiliate === 0);
console.log(`Invariant: bookingFee 0 forfeit is 0: ${zeroForfeit}`);
console.log(`Invariant: bookingFee 0 gateway has 1 flat fee: ${gatewayIsOnePayment}`);
console.log(`Invariant: bookingFee 0 commissionBase 0 partner commission is 0: ${zeroPartnerCommission}`);
if (!zeroForfeit || !gatewayIsOnePayment || !zeroPartnerCommission) allPassed = false;

// Invariant 3: Commission is 0 in every month when affiliates is false
const noAffiliatesRes = simulate({ ...BASE_INPUTS, affiliates: false });
const commissionZeroWhenNoAffiliates = noAffiliatesRes.months.every((m) => m.affiliate === 0);
console.log(`Invariant: affiliates false gives 0 commission every month: ${commissionZeroWhenNoAffiliates}`);
if (!commissionZeroWhenNoAffiliates) allPassed = false;

// Invariant 4: partnerCommission with base inputs, 10 partners, 1000 visits and RM50 base returns 8750
const commTest = partnerCommission(BASE_INPUTS, 10, 1000, 50);
const partnerCommissionIs8750 = Math.abs(commTest - 8750) < 0.001;
console.log(`Invariant: partnerCommission(10, 1000, 50) = ${commTest} (expected 8750): ${partnerCommissionIs8750}`);
if (!partnerCommissionIs8750) allPassed = false;

// Invariant 5: A scenario saved with the old inputs opens without errors
const oldScenarioSample = {
  basicFee: 150,
  startNurses: 8,
  nursesJoining: 1.5,
  marketingPerPatient: 135,
  team: 12000,
  cloud: 250,
};
const { inputs: migratedInputs, wasMigrated } = (await import('./src/utils/storage.ts')).sanitizeInputs(oldScenarioSample);
const migrationSuccessful = wasMigrated && migratedInputs.patientCost === 135 && migratedInputs.basicFee === 150 && migratedInputs.bookingFee === 50;
console.log(`Invariant: Old scenario migration test: ${migrationSuccessful}`);
if (!migrationSuccessful) allPassed = false;

if (!allPassed) {
  console.error('TESTS FAILED!');
  process.exit(1);
} else {
  console.log('\nALL 12 SIMULATOR TESTS AND ALL INVARIANTS PASSED 100%!');
}
