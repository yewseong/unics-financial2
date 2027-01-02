# UNICSMED profit simulator: new pricing rules and corrected pages

This is version 3 and replaces every earlier prompt 15. It changes how UNICSMED earns money, corrects the existing pages and adds two: Partners and Payouts. All of the code is below and has been tested in a copy of this project.

**Copy every file and edit exactly as written.** Do not rewrite, shorten, restyle or "improve" anything, and do not add subtitles or explanations to the pages. Make all the changes before you run or fix anything: the project will show errors until the last file is in place. Do not copy this file into `public`.

## The new rules, for reference

1. **Patients pay only the booking fee online.** They pay the rest of the bill directly to the nurse or doctor. Card fees and refunds therefore apply only to the booking fee.
2. **Admin charge** is a share of the booking fee, for nurses and doctors. On a RM20 booking fee, 50% gives RM10 to UNICSMED and RM10 to the provider. It can never be more than the booking fee.
3. **Nobody is on a salary.** Full-time nurses are freelancers whose main income is this work.
4. **Subscription:** RM50 a month from every active nurse and doctor, full-time nurses included.
5. **New patients a month** = marketing budget divided by cost per new patient, rounded up. New nurses work the same way.
6. **Capacity** = patients a day x days worked a month, set separately for full-time nurses, part-time nurses and doctors.
7. **Partner commission** is a fixed RM amount a month, by how many active paying subscribers the partner referred: Tier 1 from 5 to 20, Tier 2 from 21 to 50, Tier 3 from 51. The amount and starting point of each tier can be changed, and it can be paid per subscriber or as one sum for the tier. It can never be more than the subscriptions those people pay.

## Step 1. Delete these files

- `src/pages/ProfitDriversPage.tsx`, `PricePage.tsx`, `PatientsPage.tsx`, `NursesPage.tsx`, `CostsPage.tsx`, `CashPage.tsx`, `VerdictPage.tsx`
- `src/components/PairedBars.tsx`, `Header.tsx`, `RecruitmentTab.tsx`, `RegulatoryNotes.tsx`, `ViabilityTests.tsx`, `WaterfallChart.tsx`
- `src/components/layout/PageTabs.tsx`
- `src/utils/drivers.ts`, `src/utils/shares.ts`
- `tests/engine.test.ts`, `tests/fixes.test.ts` (replaced by `tests/simulator.test.ts`)

## Step 2. Create these files, or replace them completely

### `src/engine.ts`

````ts
export type Inputs = {
  // Prices
  basicFee: number; advancedFee: number; specialistFee: number; assessmentFee: number;
  basicSharePct: number; advancedSharePct: number; adminChargePct: number; minNursePay: number;
  bookingFee: number; bookingFeeOnTop: boolean;
  subscription: number; // paid every month by each active nurse and doctor
  // Doctor visits
  doctorSharePct: number; doctorFee: number; doctorChargePct: number; minDoctorPay: number;
  // Demand
  patientCost: number; patientBudgetY1: number; patientBudgetY2: number; patientBudgetY3: number; patientBudgetY4: number; patientBudgetY5: number;
  freePatients: number; freeGrowthPct: number; maxPatients: number; visitsPerPatient: number; visitsPerMonth: number;
  officeHoursPct: number; lateCancelPct: number;
  // Recruiting nurses directly
  nurseCost: number; nurseBudgetEarly: number; nurseBudgetLater: number; ftSharePct: number; doctorCost: number;
  // Affiliate partners who recruit nurses
  affiliates: boolean; partnersStart: number; partnersJoining: number; partnersLeavingPct: number; nursesPerPartner: number;
  partnerDoctorPct: number; // share of the people partners bring who are doctors
  // Fixed RM a month by how many active paying subscribers a partner referred: for each one, or one sum for the tier
  commissionPerSubscriber: boolean;
  tier1Pay: number; tier2Pay: number; tier3Pay: number; tier1From: number; tier2From: number; tier3From: number;
  // Full-time nurses: freelance, living on this work, with no salary from anyone
  ftStart: number; ftLeavingPct: number; ftPerDay: number; ftDays: number; ftIncome: number;
  // Part-time providers, after work hours
  ptStart: number; ptLeavingPct: number; ptPerDay: number; ptDays: number;
  docStart: number; docJoining: number; docLeavingPct: number; docPerDay: number; docDays: number;
  onboardingCost: number;
  // Products
  consumables: number; boughtViaUnicsmedPct: number; productMarginPct: number; shippingPct: number;
  // Cost of each visit
  gatewayPct: number; gatewayFlat: number; messaging: number; insurance: number; refundPct: number;
  // People and office
  teamY1: number; teamY2: number; teamY3: number; teamY4: number; teamY5: number;
  visitsPerHire: number; hirePay: number; firstHireMonth: number; employerPct: number;
  officeRent: number; officeSetup: number; officeStartMonth: number; otherRunning: number;
  // Hosting
  useCloudflare: boolean; usdRate: number; mbPerVisit: number; otherSoftwareUsd: number;
  // Launch and funding
  penTest: number; build: number; legal: number; preLaunchMonths: number; funding: number; requiredReturnPct: number;
  feeScale: number; // always 1 in the UI; used by sensitivity and risk runs to scale every fee
};

export type Month = {
  m: number; newPatients: number; paidPatients: number; freePatients: number; newNurses: number; partnerNurses: number;
  partners: number; partnerSubscribers: number; affiliate: number; subscribers: number; subscriptions: number; patientMarketing: number; nurseMarketing: number; demand: number; visits: number;
  ftVisits: number; ptVisits: number; docVisits: number; lostOfficeHours: number; lostAfterHours: number; lostDoctor: number;
  ft: number; pt: number; doctors: number; ftBooked: number; ptBooked: number; docBooked: number; ftEarnings: number; ptEarnings: number; docEarnings: number;
  hires: number; team: number; office: number; hosting: number; other: number; oneOff: number;
  billings: number; // booking fees paid online
  direct: number; // paid by patients straight to nurses and doctors
  payFt: number; payPt: number; payDoc: number; // booking fee share sent on to full-time nurses, part-time nurses and doctors
  income: number; visitCosts: number; net: number; cumulative: number;
};

const FORFEIT_SHARE = 0.5; // UNICSMED's half of a forfeited booking fee

// One visit. Patients pay only the booking fee online. They pay the rest of the bill directly to the nurse or doctor
export function visitEconomics(s: Inputs, kind: 'nurse' | 'doctor') {
  const basic = Math.min(100, s.basicSharePct) / 100;
  const advanced = Math.min(1 - basic, s.advancedSharePct / 100);
  const followUp = basic * s.basicFee + advanced * s.advancedFee + (1 - basic - advanced) * s.specialistFee;
  const v = Math.max(1, s.visitsPerPatient);
  const fee = (kind === 'doctor' ? s.doctorFee : (s.assessmentFee + followUp * (v - 1)) / v) * s.feeScale;
  // If the booking fee is credited against the bill, it cannot be more than the visit fee
  const booking = s.bookingFeeOnTop ? s.bookingFee : Math.min(s.bookingFee, fee);
  const patientPays = fee + s.consumables + (s.bookingFeeOnTop ? booking : 0);
  const direct = patientPays - booking; // paid straight to the provider
  // The admin charge is a share of the booking fee, so it can never be more than the booking fee
  const pct = Math.min(100, Math.max(0, kind === 'doctor' ? s.doctorChargePct : s.adminChargePct)) / 100;
  const commission = booking * pct;
  const productMargin = s.consumables * s.boughtViaUnicsmedPct / 100 * (s.productMarginPct - s.shippingPct) / 100;
  const late = Math.min(0.95, s.lateCancelPct / 100);
  const latePerVisit = late / (1 - late); // late cancellations per completed visit
  const forfeits = latePerVisit * booking, forfeitGross = forfeits * FORFEIT_SHARE;
  const online = booking + forfeits; // booking fees collected, per completed visit
  // Card fees and refunds apply only to money paid online
  const gateway = booking > 0 ? online * s.gatewayPct / 100 + (1 + latePerVisit) * s.gatewayFlat : 0;
  const refunds = booking * s.refundPct / 100;
  const income = commission + productMargin + forfeitGross;
  const contribution = income - gateway - refunds - s.messaging - s.insurance;
  const payout = online - commission - forfeitGross; // the provider's share of the booking fees, sent on by UNICSMED
  const providerKeeps = patientPays - s.consumables - commission; // before dressings and the subscription
  return { fee, patientPays, booking, direct, online, commission, payout, productMargin, forfeitGross, gateway, refunds, contribution, income, providerKeeps };
}

// A few partners bring most of the providers: 20% of partners bring 60%, the next 30% bring 30%, the rest bring 10%
const PARTNER_SPREAD = [[0.2, 0.6], [0.3, 0.3], [0.5, 0.1]];

// What one partner earns a month, by how many active paying subscribers that partner referred. Either a fixed amount
// for each subscriber, or one fixed sum for the tier. It is never more than the subscriptions those people pay
export function partnerPay(s: Inputs, subscribers: number) {
  const tier = subscribers >= s.tier3From ? 3 : subscribers >= s.tier2From ? 2 : subscribers >= s.tier1From ? 1 : 0;
  const amount = [0, s.tier1Pay, s.tier2Pay, s.tier3Pay][tier];
  return { tier, pay: Math.min(s.commissionPerSubscriber ? amount * subscribers : amount, s.subscription * subscribers) };
}

// Partners in three groups, from the most to the least active: how many, and what each one has and earns
export function partnerGroups(s: Inputs, partners: number, subscribers: number) {
  return PARTNER_SPREAD.map(([people, share]) => {
    const count = partners * people, each = count > 0 ? subscribers * share / count : 0;
    return { count, each, ...partnerPay(s, each) };
  });
}

// One month of commission for all partners together
export const partnerCommission = (s: Inputs, partners: number, subscribers: number) =>
  partnerGroups(s, partners, subscribers).reduce((total, g) => total + g.count * g.pay, 0);

// People won = budget divided by cost per conversion, rounded up
export const peopleWon = (budget: number, cost: number) => Math.max(0, Math.ceil(budget / Math.max(1, cost) - 1e-9));

// Monthly hosting bill in US dollars, from the providers' published prices (30 Dec 2026)
export function hostingUsd(s: Inputs, visits: number, totalVisits: number) {
  const storedGb = totalVisits * s.mbPerVisit / 1000;
  const photos = Math.max(0, storedGb - 10) * 0.0185; // Cloudflare R2, first 10 GB free, for either host
  let base: number;
  if (s.useCloudflare) {
    const requestsM = visits * 500 / 1e6, cpuM = visits * 5000 / 1e6; // assumed 500 requests of 10 ms per visit
    base = 5 + Math.max(0, requestsM - 10) * 0.30 + Math.max(0, cpuM - 30) * 0.02;
  } else if (visits < 500) base = 25 + 25 + 19;      // Pro workspace, 1 web service (1c-2g), Postgres 0.5c-1g
  else if (visits < 2000) base = 25 + 2 * 25 + 55 + 10; // 2 web services, Postgres 1c-4g, Key Value 256mb
  else base = 25 + 2 * 85 + 100 + 20;                // 2 web services (2c-4g), Postgres 2c-8g, Key Value 1g
  return base + photos + s.otherSoftwareUsd;
}

export function simulate(s: Inputs) {
  const kinds = { nurse: visitEconomics(s, 'nurse'), doctor: visitEconomics(s, 'doctor') };
  const v = Math.max(1, s.visitsPerPatient);
  const perMonth = Math.max(1, s.visitsPerMonth);
  const cohortMonths = Math.ceil(v / perMonth);
  const onCost = 1 + s.employerPct / 100; // EPF, SOCSO and EIS paid by the employer
  const teamPay = [s.teamY1, s.teamY2, s.teamY3, s.teamY4, s.teamY5].map(x => x * onCost);
  const steady = s.otherRunning + s.penTest / 12;
  const discount = Math.pow(1 + s.requiredReturnPct / 100, 1 / 12);
  const oneOff = s.build + s.legal + s.penTest + (s.ftStart + s.ptStart + s.docStart) * s.onboardingCost;
  const budgets = [s.patientBudgetY1, s.patientBudgetY2, s.patientBudgetY3, s.patientBudgetY4, s.patientBudgetY5];
  const ftShare = s.ftSharePct / 100;
  const ftPerMonth = s.ftPerDay * s.ftDays, ptPerMonth = s.ptPerDay * s.ptDays, docPerMonth = s.docPerDay * s.docDays;
  const subscriptionCost = s.subscription > 0 ? s.subscription * s.gatewayPct / 100 + s.gatewayFlat : 0; // payment fee on each one
  const months: Month[] = [];
  const arrivals: number[] = [];
  let cumulative = 0, npv = 0, lowest = 0, lowestMonth = 0, k = 0;
  let breakEvenMonth: number | null = null, paybackMonth: number | null = null, firstProfitMonth: number | null = null;

  const record = (row: Omit<Month, 'cumulative' | 'net'>) => {
    const net = row.income - row.visitCosts - row.affiliate - row.patientMarketing - row.nurseMarketing - row.team - row.office - row.hosting - row.other - row.oneOff;
    cumulative += net;
    npv += net / Math.pow(discount, k++);
    if (cumulative < lowest) { lowest = cumulative; lowestMonth = row.m; }
    months.push({ ...row, net, cumulative });
    return net;
  };

  const none = { newPatients: 0, paidPatients: 0, freePatients: 0, newNurses: 0, partnerNurses: 0, partners: 0, partnerSubscribers: 0, affiliate: 0, subscribers: 0, subscriptions: 0,
    patientMarketing: 0, nurseMarketing: 0, demand: 0, visits: 0, ftVisits: 0, ptVisits: 0, docVisits: 0, lostOfficeHours: 0, lostAfterHours: 0,
    lostDoctor: 0, ft: 0, pt: 0, doctors: 0, ftBooked: 0, ptBooked: 0, docBooked: 0, ftEarnings: 0, ptEarnings: 0, docEarnings: 0, hires: 0, office: 0,
    billings: 0, direct: 0, payFt: 0, payPt: 0, payDoc: 0, income: 0, visitCosts: 0 };
  const pre = Math.max(0, Math.round(s.preLaunchMonths));
  // With no months before launch, the one-off costs are recorded as month 0
  if (pre < 1) record({ ...none, m: 0, team: 0, hosting: 0, other: 0, oneOff });
  for (let i = 0; i < pre; i++) { // half of year 1 running costs before launch
    record({ ...none, m: i - pre + 1, team: teamPay[0] / 2, hosting: hostingUsd(s, 0, 0) * s.usdRate, other: steady / 2, oneOff: i === 0 ? oneOff : 0 });
  }

  let ft = s.ftStart, pt = s.ptStart, doctors = s.docStart, partnerFt = 0, partnerPt = 0, partnerDoctors = 0;
  let partners = s.affiliates ? s.partnersStart : 0, totalVisits = 0, docTotal = 0;
  for (let m = 1; m <= 60; m++) {
    const year = Math.ceil(m / 12);
    // Patients: unpaid ones first, if any, then the budget divided by the cost per conversion, rounded up, to the ceiling
    const freePatients = Math.min(s.maxPatients, s.freePatients * Math.pow(1 + s.freeGrowthPct / 100, m - 1));
    const cost = Math.max(1, s.patientCost);
    const paidPatients = Math.min(peopleWon(budgets[year - 1], cost), s.maxPatients - freePatients);
    const newPatients = freePatients + paidPatients;
    const patientMarketing = Math.min(budgets[year - 1], paidPatients * cost); // money beyond the ceiling is not spent
    arrivals.push(newPatients);
    let demand = 0;
    for (let j = 0; j < cohortMonths && j < m; j++) demand += arrivals[m - 1 - j] * Math.min(perMonth, v - j * perMonth);
    let directNurses = 0, partnerNurses = 0, nurseMarketing = 0;
    if (m > 1) {
      // Nurses: bought directly at the cost per conversion, or brought in by partners
      const nurseBudget = year <= 2 ? s.nurseBudgetEarly : s.nurseBudgetLater;
      directNurses = peopleWon(nurseBudget, s.nurseCost);
      const referred = partners * s.nursesPerPartner, referredDoctors = referred * s.partnerDoctorPct / 100;
      partnerNurses = referred - referredDoctors;
      const joined = directNurses + partnerNurses, stayFt = 1 - s.ftLeavingPct / 100, stayPt = 1 - s.ptLeavingPct / 100, stayDoc = 1 - s.docLeavingPct / 100;
      ft = ft * stayFt + joined * ftShare;
      pt = pt * stayPt + joined * (1 - ftShare);
      partnerFt = partnerFt * stayFt + partnerNurses * ftShare;
      partnerPt = partnerPt * stayPt + partnerNurses * (1 - ftShare);
      partnerDoctors = partnerDoctors * stayDoc + referredDoctors;
      if (s.affiliates) partners = partners * (1 - s.partnersLeavingPct / 100) + s.partnersJoining;
      nurseMarketing = nurseBudget + s.docJoining * s.doctorCost + (joined + s.docJoining + referredDoctors) * s.onboardingCost;
      doctors = doctors * stayDoc + s.docJoining + referredDoctors;
    }
    // Doctors work after hours only, and only doctors can do doctor visits
    const wantDoctor = demand * s.doctorSharePct / 100, docCap = doctors * docPerMonth;
    const docVisits = Math.min(wantDoctor, docCap);
    // Office-hours visits need a full-timer. After hours, part-timers go first and full-timers fill gaps
    const wantNurse = demand - wantDoctor, wantOffice = wantNurse * s.officeHoursPct / 100, wantAfter = wantNurse - wantOffice;
    const ftCap = ft * ftPerMonth, ptCap = pt * ptPerMonth;
    const office = Math.min(wantOffice, ftCap);
    const spare = ftCap - office;
    const ptVisits = Math.min(wantAfter, ptCap);
    const ftAfter = Math.min(wantAfter - ptVisits, spare);
    const ftVisits = office + ftAfter;
    const visits = ftVisits + ptVisits + docVisits;
    totalVisits += visits; docTotal += docVisits;

    const nurseVisits = ftVisits + ptVisits;
    const sum = (key: 'online' | 'direct' | 'income' | 'contribution') => nurseVisits * kinds.nurse[key] + docVisits * kinds.doctor[key];
    // Every active nurse and doctor pays the subscription
    const subscribers = ft + pt + doctors, subscriptions = subscribers * s.subscription;
    const partnerSubscribers = partnerFt + partnerPt + partnerDoctors;
    const affiliate = partnerCommission(s, partners, partnerSubscribers);
    const visitIncome = sum('income');
    const hires = m >= s.firstHireMonth ? Math.floor(visits / Math.max(1, s.visitsPerHire)) : 0;
    // What each person earns a month: visit fees paid directly, plus UNICSMED's payout, less the subscription
    const earns = (visitsDone: number, people: number, k: typeof kinds.nurse) =>
      people > 0 ? visitsDone / people * (k.direct - s.consumables + k.payout) - s.subscription : 0;
    const net = record({
      m, newPatients, paidPatients, freePatients, newNurses: directNurses + partnerNurses, partnerNurses, partners,
      partnerSubscribers, affiliate, subscribers, subscriptions,
      patientMarketing, nurseMarketing, demand, visits, ftVisits, ptVisits, docVisits,
      lostOfficeHours: wantOffice - office, lostAfterHours: wantAfter - ftAfter - ptVisits, lostDoctor: wantDoctor - docVisits,
      ft, pt, doctors, ftBooked: ftVisits / (ftCap || 1), ptBooked: ptVisits / (ptCap || 1), docBooked: docVisits / (docCap || 1),
      ftEarnings: earns(ftVisits, ft, kinds.nurse), ptEarnings: earns(ptVisits, pt, kinds.nurse), docEarnings: earns(docVisits, doctors, kinds.doctor),
      hires, team: teamPay[year - 1] + hires * s.hirePay * onCost,
      office: m >= s.officeStartMonth ? s.officeRent : 0,
      hosting: hostingUsd(s, visits, totalVisits) * s.usdRate, other: steady,
      oneOff: m === s.officeStartMonth ? s.officeSetup : 0,
      billings: sum('online'), direct: sum('direct'),
      payFt: ftVisits * kinds.nurse.payout, payPt: ptVisits * kinds.nurse.payout, payDoc: docVisits * kinds.doctor.payout,
      income: visitIncome + subscriptions,
      visitCosts: visitIncome - sum('contribution') + subscribers * subscriptionCost,
    });
    if (net >= 0) { firstProfitMonth ??= m; breakEvenMonth ??= m; } else breakEvenMonth = null; // must hold to month 60
    if (cumulative >= 0) { paybackMonth ??= m; } else paybackMonth = null;
  }

  // Average visit over five years, weighted by who did the visits
  const t = totalVisits || 1, wDoc = totalVisits ? docTotal / t : 0, wNurse = 1 - wDoc;
  const unit = Object.fromEntries((Object.keys(kinds.nurse) as (keyof typeof kinds.nurse)[])
    .map(key => [key, kinds.nurse[key] * wNurse + kinds.doctor[key] * wDoc])) as typeof kinds.nurse;
  const keptPerVisit = unit.contribution;

  // Visits a month needed to cover each year's costs, after subscriptions have paid their part
  const breakEvenVisits = [1, 2, 3, 4, 5].map(y => {
    const rows = months.filter(r => r.m > 12 * (y - 1) && r.m <= 12 * y);
    const fixed = rows.reduce((a, r) => a + r.team - r.hires * s.hirePay * onCost + r.office + r.hosting + r.other + r.patientMarketing + r.nurseMarketing + r.affiliate - r.subscribers * (s.subscription - subscriptionCost), 0) / 12;
    const hirePerVisit = 12 * y > s.firstHireMonth ? s.hirePay * onCost / Math.max(1, s.visitsPerHire) : 0;
    const left = keptPerVisit - hirePerVisit;
    return fixed <= 0 ? 0 : left > 0 ? fixed / left : null;
  });
  const all = (key: 'demand' | 'visits') => months.reduce((a, r) => a + r[key], 0);
  return {
    kinds, unit, keptPerVisit, lostPct: 100 * (1 - all('visits') / (all('demand') || 1)), months, oneOff, npv, breakEvenMonth, firstProfitMonth, paybackMonth, lowestMonth, breakEvenVisits,
    fundingNeeded: -lowest, fiveYearCash: cumulative, patientValue: keptPerVisit * v,
  };
}
````

### `src/constants/presets.ts`

````ts
import type { Inputs } from '../engine.ts';
import type { AssumptionsMetadataMap, InputCategory, ScenarioPreset } from '../types.ts';

type Key = keyof Inputs;
// key, label, unit, base, lowest, highest, step, help, note
type Row = [Key, string, string, number, number, number, number, string, string];
// key, label, base, options, help, note
type Choice = [Key, string, boolean, { value: boolean; label: string }[], string, string];

// Every input in the simulator. Its base value, limits and wording are set here and nowhere else
const GROUPS: { id: string; title: string; rows: Row[]; choices?: Choice[] }[] = [
  {
    id: 'prices', title: 'Prices and admin charge',
    rows: [
      ['basicFee', 'Basic Dressing fee', 'RM', 160, 60, 400, 5, 'Market check: from RM150 to RM160', 'Market check: local Klang Valley nursing from RM150 to RM160'],
      ['advancedFee', 'Advanced Wound Care fee', 'RM', 220, 80, 500, 5, 'Assumed; spec leaves it to be set', 'Assumed tier premium for specialized dressing changes'],
      ['specialistFee', 'Specialist (NPWT) fee', 'RM', 320, 100, 800, 10, 'Assumed; confirm with clinical lead', 'Assumed NPWT specialist fee; subject to clinical lead review'],
      ['assessmentFee', 'First Assessment fee', 'RM', 200, 0, 500, 5, 'Assumed; required for every new patient', 'Required comprehensive initial patient assessment'],
      ['bookingFee', 'Booking fee, paid when booking', 'RM', 50, 0, 300, 5, 'Spec: RM50; the admin charge is a share of this', 'Spec: RM50; the admin charge is a share of this'],
      ['subscription', 'Monthly subscription per nurse or doctor', 'RM', 50, 0, 500, 5, 'Paid every month by each active nurse and doctor', 'Paid every month by each active nurse and doctor'],
      ['basicSharePct', 'Follow-ups at Basic tier', '%', 50, 0, 100, 1, 'Share of recurring follow-up visits', 'Projected distribution based on typical chronic wound profiles'],
      ['advancedSharePct', 'Follow-ups at Advanced tier', '%', 40, 0, 100, 1, 'The rest are Specialist', 'Projected distribution based on diabetic ulcer severity'],
      ['adminChargePct', 'Admin charge, share of booking fee', '%', 50, 0, 100, 1, 'On a RM20 booking fee, 50% means RM10 each for UNICSMED and the nurse', 'Share of the booking fee kept by UNICSMED; to be decided'],
      ['minNursePay', 'Lowest pay per visit nurses accept', 'RM', 110, 40, 300, 5, 'Assumed; ask 10 providers before launch', 'Estimated floor pay acceptable to freelance staff nurses'],
    ],
    choices: [
      ['bookingFeeOnTop', 'How the booking fee is charged', false, [{ value: false, label: 'Credited against the bill' }, { value: true, label: 'Added on top of the visit fee' }], 'Whether booking fee is credited against treatment or charged on top', 'Booking fee credited vs charged on top policy'],
    ],
  },
  {
    id: 'patient_marketing', title: 'Patient marketing',
    rows: [
      ['patientCost', 'Cost per conversion, one new patient', 'RM', 120, 5, 2000, 5, 'Assumed; new patients = budget divided by this, rounded up', 'Patient advertising spend divided by new paying patients'],
      ['patientBudgetY1', 'Marketing budget per month, year 1', 'RM', 3000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget covering Years 1 to 5'],
      ['patientBudgetY2', 'Marketing budget per month, year 2', 'RM', 7000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 2'],
      ['patientBudgetY3', 'Marketing budget per month, year 3', 'RM', 15000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 3'],
      ['patientBudgetY4', 'Marketing budget per month, year 4', 'RM', 20000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 4'],
      ['patientBudgetY5', 'Marketing budget per month, year 5', 'RM', 20000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 5'],
      ['freePatients', 'Unpaid new patients in month 1', '', 0, 0, 200, 1, 'Optional; on top of those won by marketing', 'Unpaid new patients in month 1 from clinics and word of mouth'],
      ['freeGrowthPct', 'Monthly growth in unpaid patients', '%', 0, 0, 30, 0.5, 'Assumed', 'Monthly compound growth in unpaid patient referrals'],
      ['maxPatients', 'Most new patients per month', '', 200, 10, 1500, 10, 'Your ceiling; budget beyond it is not spent', 'Platform operating capacity ceiling in service zones'],
    ],
  },
  {
    id: 'visits', title: 'Visits',
    rows: [
      ['visitsPerPatient', 'Visits per patient', '', 12, 1, 60, 1, 'Assumed; includes the First Assessment', 'Average dressing change cycle (12 visits per healing cohort)'],
      ['visitsPerMonth', 'Visits per patient per month', '', 10, 1, 30, 1, 'Spec: a dressing change every 2 to 3 days', 'Clinical cadence: dressing change every 2 to 3 days'],
      ['officeHoursPct', 'Visits wanted in office hours', '%', 60, 0, 100, 5, 'Assumed; only full-timers can take these', 'Visits requested during 9am-5pm office hours'],
      ['lateCancelPct', 'Late cancellations and no-shows', '%', 4, 0, 30, 1, 'The booking fee is forfeited, half to UNICSMED', 'Estimated no-show rate with forfeited booking fee'],
    ],
  },
  {
    id: 'recruiting_nurses', title: 'Recruiting nurses directly',
    rows: [
      ['nurseCost', 'Cost per conversion, one new nurse', 'RM', 200, 5, 5000, 10, 'Assumed; new nurses = budget divided by this, rounded up', 'Cost per conversion, one new nurse via job boards and ads'],
      ['nurseBudgetEarly', 'Recruitment budget per month, years 1 and 2', 'RM', 200, 0, 50000, 50, 'Assumed; RM200 finds one nurse a month', 'Nurse recruitment budget per month, Years 1 and 2'],
      ['nurseBudgetLater', 'Recruitment budget per month, years 3 to 5', 'RM', 400, 0, 50000, 50, 'Assumed', 'Nurse recruitment budget per month, Years 3 to 5'],
      ['ftSharePct', 'New nurses who work full-time', '%', 25, 0, 100, 5, 'Assumed; includes those from partners', 'Share of new providers working full-time'],
      ['doctorCost', 'Cost per conversion, one new doctor', 'RM', 400, 0, 10000, 50, 'Assumed', 'Cost per conversion for registered doctor onboarding'],
      ['onboardingCost', 'Cost to onboard any provider', 'RM', 150, 0, 1000, 10, 'Selfie and ID check, review time', 'Credential verification, background check and screening'],
    ],
  },
  {
    id: 'partner_programme', title: 'Partner programme for recruiting nurses',
    rows: [
      ['partnersStart', 'Partners at launch', '', 3, 0, 200, 1, 'Assumed', 'Recruitment affiliate partners signed at launch'],
      ['partnersJoining', 'Partners joining per month', '', 0.5, 0, 20, 0.1, '0.5 means one every two months', 'Net new recruitment affiliate partners per month'],
      ['partnersLeavingPct', 'Partners leaving per month', '%', 3, 0, 30, 0.5, 'Assumed', 'Monthly partner churn rate'],
      ['nursesPerPartner', 'Nurses each partner brings per month', '', 0.2, 0, 5, 0.05, '0.2 means one every five months', 'Nurses each partner recruits per month'],
      ['partnerDoctorPct', 'Doctors among the people partners bring', '%', 5, 0, 100, 1, 'Assumed; the rest are nurses', 'Share of the people partners bring who are doctors'],
      ['tier1Pay', 'Tier 1, pays a month', 'RM', 5, 0, 1000, 1, 'Assumed; fixed amount out of the subscription', 'Fixed RM a month by tier, Tiers 1 to 3'],
      ['tier2Pay', 'Tier 2, pays a month', 'RM', 10, 0, 1000, 1, 'Assumed; fixed amount out of the subscription', 'Fixed RM a month at Tier 2'],
      ['tier3Pay', 'Tier 3, pays a month', 'RM', 15, 0, 1000, 1, 'Assumed; fixed amount out of the subscription', 'Fixed RM a month at Tier 3'],
      ['tier1From', 'Tier 1 starts at', '', 5, 1, 1000, 1, 'Active paying subscribers the partner referred', 'Active subscribers a partner needs for Tier 1'],
      ['tier2From', 'Tier 2 starts at', '', 21, 1, 1000, 1, 'Active paying subscribers the partner referred', 'Active subscribers a partner needs for Tier 2'],
      ['tier3From', 'Tier 3 starts at', '', 51, 1, 1000, 1, 'Active paying subscribers the partner referred', 'Active subscribers a partner needs for Tier 3'],
    ],
    choices: [
      ['affiliates', 'Partner programme', true, [{ value: false, label: 'Off' }, { value: true, label: 'On' }], 'Enable or disable the affiliate partner recruitment channel', 'Partner recruitment affiliate programme toggle'],
      ['commissionPerSubscriber', 'Commission is paid as', true, [{ value: true, label: 'Per active subscriber' }, { value: false, label: 'One sum for the tier' }], 'Either way it is a fixed RM amount a month', 'Fixed amount per subscriber, or one fixed sum per tier'],
    ],
  },
  {
    id: 'ft_providers', title: 'Full-time nurses, freelance',
    rows: [
      ['ftStart', 'At launch', '', 4, 0, 200, 1, 'Assumed', 'Full-time providers recruited at launch'],
      ['ftLeavingPct', 'Leaving per month', '%', 3, 0, 20, 0.5, 'Assumed', 'Monthly attrition rate of full-time providers'],
      ['ftPerDay', 'Patients a day per full-time nurse', '', 4, 0.5, 12, 0.5, 'Assumed; published home nursing figures run from about 4 to 7', 'Patients a full-timer can see in a day'],
      ['ftDays', 'Days a month per full-time nurse', '', 22, 1, 31, 1, 'Assumed', 'Days a month a full-timer works'],
      ['ftIncome', 'Income each needs a month', 'RM', 4000, 1700, 12000, 100, 'Assumed; they have no other salary', 'Monthly earnings a full-time freelance nurse needs'],
    ],
  },
  {
    id: 'pt_nurses', title: 'Part-time nurses, after work hours',
    rows: [
      ['ptStart', 'At launch', '', 10, 0, 200, 1, 'Assumed', 'Part-time nurses available after hours at launch'],
      ['ptLeavingPct', 'Leaving per month', '%', 3, 0, 20, 0.5, 'Assumed', 'Monthly turnover of freelance nurses'],
      ['ptPerDay', 'Patients a day per part-time nurse', '', 2, 0.5, 12, 0.5, 'Assumed; evenings and weekends', 'Patients a part-time nurse can see on a working evening'],
      ['ptDays', 'Days a month per part-time nurse', '', 8, 1, 31, 1, 'Assumed', 'Days a month a part-time nurse works'],
    ],
  },
  {
    id: 'pt_doctors', title: 'Part-time doctors, after work hours',
    rows: [
      ['docStart', 'At launch', '', 2, 0, 100, 1, 'Assumed', 'Part-time registered doctors available at launch'],
      ['docJoining', 'Joining per month', '', 0.5, 0, 20, 0.5, '0.5 means one every two months', 'Net new doctors joining per month'],
      ['docLeavingPct', 'Leaving per month', '%', 3, 0, 20, 0.5, 'Assumed', 'Monthly turnover of freelance doctors'],
      ['docPerDay', 'Patients a day per doctor', '', 2, 0.5, 12, 0.5, 'Assumed; evenings and weekends', 'Patients a doctor can see on a working evening'],
      ['docDays', 'Days a month per doctor', '', 5, 1, 31, 1, 'Assumed', 'Days a month a doctor works'],
      ['doctorSharePct', 'Visits that need a doctor', '%', 5, 0, 50, 1, 'Assumed; confirm with clinical lead', 'Share of visits needing doctor debridement or surgical review'],
      ['doctorFee', 'Doctor visit fee', 'RM', 400, 100, 1200, 10, 'Market check: RM150 to RM450 plus a house call fee', 'Market check: RM150 to RM450 plus house call fee'],
      ['doctorChargePct', 'Doctor admin charge, share of booking fee', '%', 50, 0, 100, 1, 'Same rule as for nurses', 'Share of the booking fee on doctor visits kept by UNICSMED'],
      ['minDoctorPay', 'Lowest pay per visit doctors accept', 'RM', 250, 50, 800, 10, 'Assumed', 'Floor pay acceptable to freelance medical officers'],
    ],
  },
  {
    id: 'team_pay', title: 'Core team pay per month',
    rows: [
      ['teamY1', 'Year 1', 'RM', 5000, 0, 150000, 500, 'Bootstrap; total for everyone, before EPF', 'Bootstrap core founder pay in Year 1'],
      ['teamY2', 'Year 2', 'RM', 8000, 0, 150000, 500, 'Bootstrap', 'Bootstrap core team pay in Year 2'],
      ['teamY3', 'Year 3', 'RM', 15000, 0, 150000, 500, 'Assumed', 'Standard core team pay in Year 3'],
      ['teamY4', 'Year 4', 'RM', 20000, 0, 150000, 500, 'Assumed', 'Scaled core team pay in Year 4'],
      ['teamY5', 'Year 5', 'RM', 25000, 0, 150000, 500, 'Assumed', 'Mature core team pay in Year 5'],
      ['employerPct', 'EPF, SOCSO and EIS on top', '%', 15, 0, 30, 0.5, '13% + 1.75% + 0.2% for pay up to RM5,000', 'Statutory employer contributions: EPF 13%, SOCSO 1.75%, EIS 0.2%'],
    ],
  },
  {
    id: 'extra_staff', title: 'Extra staff as traction grows',
    rows: [
      ['visitsPerHire', 'Add one person for every', '', 500, 50, 5000, 50, 'Visits a month', 'Operational visits required to justify 1 additional employee'],
      ['hirePay', 'Pay per person per month', 'RM', 3500, 1700, 15000, 100, 'Assumed; before EPF', 'Base monthly salary for operational support hires'],
      ['firstHireMonth', 'Earliest month to hire', '', 25, 1, 61, 1, '25 is the start of year 3; 61 means never', 'Earliest month to hire non-founder staff (Month 25)'],
    ],
  },
  {
    id: 'office_running', title: 'Office and other running costs',
    rows: [
      ['officeStartMonth', 'Office starts in month', '', 25, 1, 61, 1, '25 is the start of year 3; 61 means never', 'Month physical office opens (Month 25 / Year 3)'],
      ['officeRent', 'Office rent and utilities per month', 'RM', 3500, 0, 40000, 100, 'Assumed', 'Monthly office rent and utilities starting in Year 3'],
      ['officeSetup', 'Deposit and setup, one-off', 'RM', 15000, 0, 300000, 1000, 'Assumed; paid when the office starts', 'One-off office rental deposit, renovation, and furniture'],
      ['otherRunning', 'Insurance, accounting, phones per month', 'RM', 2000, 0, 40000, 100, 'Assumed; needed from day one', 'Accounting, telecom, secretarial, and operational running costs'],
      ['penTest', 'Penetration test per year', 'RM', 35000, 0, 150000, 1000, 'Spec requires one yearly; get quotes', 'Annual third-party penetration testing budget'],
    ],
  },
  {
    id: 'hosting', title: 'Hosting',
    rows: [
      ['otherSoftwareUsd', 'Email, monitoring and backups per month', 'USD', 50, 0, 2000, 5, 'Assumed', 'Email, DNS, monitoring, logging and backup tools'],
      ['mbPerVisit', 'Wound photos stored per visit', 'MB', 10, 0, 200, 1, 'Assumed', 'Average photo storage generated per clinical visit'],
      ['usdRate', 'Ringgit per US dollar', 'RM', 4.16, 3, 6, 0.01, 'Rate on 29 Dec 2026', 'MYR per USD foreign exchange rate'],
    ],
    choices: [
      ['useCloudflare', 'Hosting company', false, [{ value: false, label: 'Render' }, { value: true, label: 'Cloudflare' }], 'Render container hosting vs Cloudflare Workers & R2', 'Render container hosting vs Cloudflare Workers published rates'],
    ],
  },
  {
    id: 'products', title: 'Dressings and products',
    rows: [
      ['consumables', 'Consumables billed per visit', 'RM', 40, 0, 300, 5, 'Assumed', 'Average dressing material bill per visit'],
      ['boughtViaUnicsmedPct', 'Bought through UNICSMED', '%', 70, 0, 100, 5, 'Assumed', 'Share of nurses purchasing supplies through UNICSMED store'],
      ['productMarginPct', 'Margin over dealer price', '%', 25, 0, 60, 1, 'Share of the price to providers', 'Wholesale-to-retail margin on dressings'],
      ['shippingPct', 'Shipping and handling', '%', 8, 0, 30, 1, 'Share of the price to providers', 'Courier delivery and handling fee'],
    ],
  },
  {
    id: 'visit_costs', title: 'Cost of each visit',
    rows: [
      ['gatewayPct', 'Payment fee, percentage', '%', 1.5, 0, 5, 0.1, 'Market check: wallets 1.5%', 'Market check: payment gateway schedule (wallets 1.5%)'],
      ['gatewayFlat', 'Payment fee, flat, per payment', 'RM', 1, 0, 3, 0.05, 'One payment per booking', 'Standard payment processing per-transaction charge'],
      ['messaging', 'WhatsApp, codes and maps', 'RM', 1.5, 0, 10, 0.5, 'Assumed', 'Transactional WhatsApp and SMS provider rates'],
      ['insurance', 'Insurance and incident reserve', 'RM', 3, 0, 30, 0.5, 'Assumed; get a broker quote', 'Malpractice indemnity and incident reserve estimate'],
      ['refundPct', 'Booking fees refunded', '%', 1.5, 0, 10, 0.5, 'Share of booking fees', 'Share of booking fees refunded to patients'],
    ],
  },
  {
    id: 'launch_funding', title: 'Launch and funding',
    rows: [
      ['build', 'Build and integration, one-off', 'RM', 180000, 0, 1500000, 5000, 'Assumed; lower it if you build in AI Studio yourself', 'Software platform build and integration investment'],
      ['legal', 'Legal and licensing, one-off', 'RM', 50000, 0, 500000, 5000, 'Assumed', 'Act 586, MDA, and freelance contract counsel retainer'],
      ['preLaunchMonths', 'Months before first visit', '', 4, 0, 24, 1, 'Half of year 1 running costs are paid in this time', 'Setup and regulatory preparation lead time'],
      ['funding', 'Money UNICSMED can commit', 'RM', 800000, 0, 5000000, 10000, 'Your decision', 'Capital allocation decision from UNICSMED board'],
      ['requiredReturnPct', 'Return UNICSMED requires per year', '%', 15, 0, 40, 1, 'Used to discount later cash', 'Corporate target rate of return (15% per annum)'],
    ],
  },
];

export const INPUT_CATEGORIES: InputCategory[] = GROUPS.map(({ id, title, rows, choices = [] }) => ({
  id,
  title,
  description: '',
  fields: rows.map(([key, label, unit, base, min, max, step, helpText]) => ({ key, label, groupTitle: title, unit, base, min, max, step, helpText })),
  choices: choices.map(([key, label, base, options, helpText]) => ({ key, label, groupTitle: title, options, base, helpText })),
}));

export const BASE_INPUTS = {
  ...Object.fromEntries(GROUPS.flatMap((g) => [...g.rows.map((r) => [r[0], r[3]]), ...(g.choices ?? []).map((c) => [c[0], c[2]])])),
  feeScale: 1, // hidden; used only by the risk simulation
} as Inputs;

export const DEFAULT_ASSUMPTIONS_METADATA = Object.fromEntries(
  GROUPS.flatMap((g) => [...g.rows.map((r) => [r[0], r[8]]), ...(g.choices ?? []).map((c) => [c[0], c[5]])]).map(([key, note]) => [key, { source: 'Estimate', note }]),
) as AssumptionsMetadataMap;

export const PRESET_SCENARIOS: ScenarioPreset[] = [
  { id: 'base', name: 'Base case', description: 'Bootstrap team in years 1 and 2, with the partner programme from launch.', inputs: BASE_INPUTS },
  {
    id: 'cautious',
    name: 'Cautious',
    description: 'Lower admin charge, costlier patients, fewer visits and a later, dearer launch.',
    inputs: {
      ...BASE_INPUTS, adminChargePct: 40, doctorChargePct: 40, patientCost: 200, maxPatients: 120, visitsPerPatient: 8, nursesPerPartner: 0.1,
      ftPerDay: 3, ptDays: 6, build: 250000, preLaunchMonths: 6,
    },
  },
  {
    id: 'ambitious',
    name: 'Ambitious',
    description: 'Higher admin charge, cheaper and larger patient marketing, more visits and more active partners.',
    inputs: {
      ...BASE_INPUTS, adminChargePct: 75, doctorChargePct: 75, patientCost: 90, patientBudgetY1: 4500, patientBudgetY2: 10500, patientBudgetY3: 22500,
      patientBudgetY4: 30000, patientBudgetY5: 30000, maxPatients: 350, visitsPerPatient: 14, partnersJoining: 1, nursesPerPartner: 0.4,
    },
  },
];
````

### `src/constants/pageInputs.ts`

````ts
import type { Inputs } from '../engine.ts';

export type PageId = 'drivers' | 'price' | 'patients' | 'nurses' | 'partners' | 'payouts' | 'costs' | 'cash' | 'verdict';

export const PAGE_INPUTS: Record<PageId, { visible: (keyof Inputs)[]; more: (keyof Inputs)[] }> = {
  drivers: {
    visible: [
      'bookingFee',
      'adminChargePct',
      'subscription',
      'visitsPerPatient',
      'maxPatients',
      'patientCost',
      'patientBudgetY1', // moves all five years together
      'teamY1', // moves all five years together
      'build',
    ],
    more: [],
  },
  price: {
    visible: ['bookingFee', 'adminChargePct', 'doctorChargePct', 'subscription', 'bookingFeeOnTop', 'basicFee', 'advancedFee', 'doctorFee'],
    more: ['specialistFee', 'assessmentFee', 'basicSharePct', 'advancedSharePct', 'doctorSharePct', 'consumables', 'boughtViaUnicsmedPct',
      'productMarginPct', 'shippingPct', 'lateCancelPct', 'gatewayPct', 'gatewayFlat', 'messaging', 'insurance', 'refundPct'],
  },
  patients: {
    visible: ['patientCost', 'patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'visitsPerPatient'],
    more: ['patientBudgetY4', 'patientBudgetY5', 'maxPatients', 'visitsPerMonth', 'officeHoursPct', 'freePatients', 'freeGrowthPct'],
  },
  nurses: {
    visible: ['ftPerDay', 'ftDays', 'ptPerDay', 'ptDays', 'docPerDay', 'docDays', 'nurseCost', 'nurseBudgetEarly', 'nurseBudgetLater'],
    more: ['ftSharePct', 'ftStart', 'ftLeavingPct', 'ptStart', 'ptLeavingPct', 'docStart', 'docJoining', 'docLeavingPct', 'doctorCost', 'onboardingCost'],
  },
  partners: {
    visible: ['commissionPerSubscriber', 'tier1Pay', 'tier2Pay', 'tier3Pay', 'tier1From', 'tier2From', 'tier3From', 'nursesPerPartner'],
    more: ['affiliates', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'partnerDoctorPct'],
  },
  // Shortcuts to inputs that belong to Price and Partners
  payouts: {
    visible: ['bookingFee', 'adminChargePct', 'doctorChargePct', 'subscription', 'tier1Pay', 'tier2Pay', 'tier3Pay'],
    more: [],
  },
  costs: {
    visible: ['teamY1', 'teamY2', 'teamY3', 'officeStartMonth', 'officeRent', 'visitsPerHire'],
    more: [
      'teamY4',
      'teamY5',
      'employerPct',
      'hirePay',
      'firstHireMonth',
      'officeSetup',
      'otherRunning',
      'penTest',
      'useCloudflare',
      'otherSoftwareUsd',
      'mbPerVisit',
      'usdRate',
    ],
  },
  cash: {
    visible: ['funding', 'build', 'legal', 'preLaunchMonths'],
    more: [],
  },
  verdict: {
    visible: ['requiredReturnPct', 'minNursePay', 'minDoctorPay', 'ftIncome'],
    more: [],
  },
};
````

### `src/utils/driverComparison.ts`

````ts
import { Inputs, simulate } from '../engine.ts';

type Result = ReturnType<typeof simulate>;
export type Driver = {
  id: string;
  group: 'revenue' | 'cost';
  label: string;
  format: 'number' | 'decimal' | 'percent' | 'money';
  keys: (keyof Inputs)[]; // every input this driver covers
  value: (s: Inputs, r: Result) => number;
  worse: (s: Inputs) => Partial<Inputs>; // the same driver, 10% worse
};

const TEAM = ['teamY1', 'teamY2', 'teamY3', 'teamY4', 'teamY5'] as const;
const BUDGET = ['patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'patientBudgetY4', 'patientBudgetY5'] as const;
const mean = (s: Inputs, keys: readonly (keyof Inputs)[]) => keys.reduce((a, k) => a + Number(s[k]), 0) / keys.length;
const scale = (s: Inputs, keys: readonly (keyof Inputs)[], x: number) =>
  Object.fromEntries(keys.map((k) => [k, Number(s[k]) * x])) as Partial<Inputs>;
const at = (r: Result, m: number) => r.months.find((x) => x.m === m)!;

export const DRIVERS: Driver[] = [
  { id: 'booking', group: 'revenue', label: 'Booking fee', format: 'money', keys: ['bookingFee', 'bookingFeeOnTop'],
    value: (s) => s.bookingFee, worse: (s) => scale(s, ['bookingFee'], 0.9) },
  { id: 'charge', group: 'revenue', label: 'Admin charge, share of booking fee', format: 'percent', keys: ['adminChargePct', 'doctorChargePct'],
    value: (s) => s.adminChargePct, worse: (s) => scale(s, ['adminChargePct', 'doctorChargePct'], 0.9) },
  { id: 'visits', group: 'revenue', label: 'Visits per patient', format: 'number', keys: ['visitsPerPatient', 'visitsPerMonth'],
    value: (s) => s.visitsPerPatient, worse: (s) => scale(s, ['visitsPerPatient'], 0.9) },
  { id: 'ceiling', group: 'revenue', label: 'Most new patients a month', format: 'number', keys: ['maxPatients'],
    value: (s) => s.maxPatients, worse: (s) => scale(s, ['maxPatients'], 0.9) },
  { id: 'capacity', group: 'revenue', label: 'Visits nurses can cover, month 24', format: 'number',
    keys: ['ftPerDay', 'ftDays', 'ptPerDay', 'ptDays', 'ftStart', 'ptStart', 'ftSharePct', 'ftLeavingPct', 'ptLeavingPct', 'nurseCost', 'nurseBudgetEarly',
      'nurseBudgetLater', 'nursesPerPartner', 'partnerDoctorPct', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'officeHoursPct'],
    value: (s, r) => at(r, 24).ft * s.ftPerDay * s.ftDays + at(r, 24).pt * s.ptPerDay * s.ptDays, worse: (s) => scale(s, ['ftPerDay', 'ptPerDay'], 0.9) },
  { id: 'subscription', group: 'revenue', label: 'Subscription a month', format: 'money', keys: ['subscription'],
    value: (s) => s.subscription, worse: (s) => scale(s, ['subscription'], 0.9) },
  { id: 'patientCost', group: 'cost', label: 'Cost per new patient', format: 'money', keys: ['patientCost'],
    value: (s) => s.patientCost, worse: (s) => scale(s, ['patientCost'], 1.1) },
  { id: 'marketing', group: 'cost', label: 'Patient marketing a month, average', format: 'money', keys: [...BUDGET],
    value: (s) => mean(s, BUDGET), worse: (s) => scale(s, BUDGET, 0.9) },
  { id: 'team', group: 'cost', label: 'Core team pay a month, average', format: 'money', keys: [...TEAM, 'employerPct'],
    value: (s) => mean(s, TEAM), worse: (s) => scale(s, TEAM, 1.1) },
  { id: 'build', group: 'cost', label: 'Build cost', format: 'money', keys: ['build'],
    value: (s) => s.build, worse: (s) => scale(s, ['build'], 1.1) },
  { id: 'commission', group: 'cost', label: 'Partner commission, Tier 1', format: 'money',
    keys: ['tier1Pay', 'tier2Pay', 'tier3Pay', 'tier1From', 'tier2From', 'tier3From', 'affiliates', 'commissionPerSubscriber'],
    value: (s) => (s.affiliates ? s.tier1Pay : 0), worse: (s) => scale(s, ['tier1Pay', 'tier2Pay', 'tier3Pay'], 1.1) },
];

// First month in which total spending passes the money committed. null = it lasts all five years
export const moneyRunsOut = (r: Result, funding: number) => r.months.find((m) => m.cumulative < -funding)?.m ?? null;

// Each driver moved alone from base to scenario. Largest effect first, then largest risk
export function compareDrivers(base: Inputs, scenario: Inputs) {
  const rb = simulate(base), rs = simulate(scenario);
  const pick = (keys: (keyof Inputs)[]) => Object.fromEntries(keys.map((k) => [k, scenario[k]])) as Partial<Inputs>;
  const rows = DRIVERS.map((d) => {
    const changed = d.keys.some((k) => scenario[k] !== base[k]);
    const alone = changed ? simulate({ ...base, ...pick(d.keys) }) : rb;
    return {
      id: d.id, group: d.group, label: d.label, format: d.format, changed,
      base: d.value(base, rb), scenario: d.value(scenario, rs),
      effect: alone.fiveYearCash - rb.fiveYearCash, // change in five-year cash
      lastingProfit: alone.breakEvenMonth, lastingProfitMoved: alone.breakEvenMonth !== rb.breakEvenMonth,
      tenPercentWorse: simulate({ ...base, ...d.worse(base) }).fiveYearCash - rb.fiveYearCash,
    };
  }).sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect) || Math.abs(b.tenPercentWorse) - Math.abs(a.tenPercentWorse));
  const covered = new Set<string>([...DRIVERS.flatMap((d) => d.keys), 'funding']);
  const others = (Object.keys(base) as (keyof Inputs)[]).filter((k) => !covered.has(k) && scenario[k] !== base[k]);
  const othersEffect = others.length ? simulate({ ...base, ...pick(others) }).fiveYearCash - rb.fiveYearCash : 0;
  return { base: rb, scenario: rs, rows, others, othersEffect };
}
````

### `src/utils/pageFigures.ts`

````ts
import type { Inputs, Month } from '../engine.ts';
import { simulate } from '../engine.ts';

export type Result = ReturnType<typeof simulate>;
export const YEARS = [1, 2, 3, 4, 5];

export const at = (r: Result, m: number) => r.months.find((x) => x.m === m)!;
export const total = (r: Result, key: keyof Month, from = 1, to = 60) =>
  r.months.filter((x) => x.m >= from && x.m <= to).reduce((a, x) => a + x[key], 0);
export const yearTotal = (r: Result, key: keyof Month, y: number) => total(r, key, 12 * y - 11, 12 * y);
export const monthlyAverage = (r: Result, key: keyof Month, y: number) => yearTotal(r, key, y) / 12;

// Running costs leave out visit costs and partner commission, which rise and fall with visits
const RUNNING: (keyof Month)[] = ['patientMarketing', 'nurseMarketing', 'team', 'office', 'hosting', 'other'];
export const runningCosts = (r: Result, y: number) => RUNNING.reduce((a, k) => a + monthlyAverage(r, k, y), 0);

// Where the patient's money goes. The rows add up to unit.patientPays
export const patientSplit = (r: Result) => ({
  direct: r.unit.direct,
  provider: r.unit.booking - r.unit.commission,
  unicsmed: r.unit.commission,
});

// What UNICSMED earns and spends on a visit. The rows add up to keptPerVisit
export const visitMargin = (s: Inputs, r: Result) => ({
  charge: r.unit.commission,
  dressings: r.unit.productMargin,
  forfeits: r.unit.forfeitGross,
  payment: -r.unit.gateway,
  refunds: -r.unit.refunds,
  messages: -(s.messaging + s.insurance),
});

// Money UNICSMED sends out in one month
export const payouts = (m: Month) => ({ ft: m.payFt, pt: m.payPt, doctors: m.payDoc, partners: m.affiliate, all: m.payFt + m.payPt + m.payDoc + m.affiliate });

// Lowest booking fee, in whole ringgit up to RM300, that gives the money back within five years. null = none does
export function bookingFeeNeeded(s: Inputs): number | null {
  const works = (fee: number) => simulate({ ...s, bookingFee: fee }).fiveYearCash >= 0;
  if (!works(300)) return null;
  let low = -1, high = 300; // works(high) is always true
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (mid >= 0 && works(mid)) high = mid; else low = mid;
  }
  return high;
}

// Each kind of provider: patients a day, days a month, and how much of that is booked in month 12
export function capacity(s: Inputs, r: Result) {
  const m = at(r, 12);
  return [
    { name: 'Full-time nurse', perDay: s.ftPerDay, days: s.ftDays, booked: m.ftBooked },
    { name: 'Part-time nurse', perDay: s.ptPerDay, days: s.ptDays, booked: m.ptBooked },
    { name: 'Doctor', perDay: s.docPerDay, days: s.docDays, booked: m.docBooked },
  ];
}
````

### `src/simulator.css`

````css
/* Layout of the profit simulator. Colours: navy #112D4E, blue #3F72AF, pale #DBE2EF, off-white #F9F7F7 */
.ps { --bg: #F9F7F7; --card: #fff; --pan: #DBE2EF; --ink: #112D4E; --mut: #4a5f7c; --line: #d3dbe8; --base: #3F72AF; --sc: #112D4E; --bad: #B3341F; --good: #1f5a96; min-height: 100vh; background: var(--bg); color: var(--ink); font-size: 16px; line-height: 1.45; }
.dark .ps { --bg: #0B1A2E; --card: #13294a; --pan: #10233f; --ink: #F9F7F7; --mut: #b4c3d9; --line: #2b4469; --base: #5b8fd0; --sc: #DBE2EF; --bad: #ff8d79; --good: #9cc4f5; }
.ps *, .ps *::before { box-sizing: border-box; min-width: 0; }
.ps button { cursor: pointer; }
.ps :focus-visible { outline: 3px solid #6ea0dc; outline-offset: 2px; }
.ps .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.ps .hd { background: #112D4E; color: #F9F7F7; padding: 14px 20px 0; }
.ps .hr { display: flex; flex-wrap: wrap; gap: 10px 24px; align-items: center; justify-content: space-between; }
.ps .hr > strong { font-size: 18px; font-weight: 700; }
.ps .pick { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.ps .pick > span { color: #DBE2EF; font-size: 14px; }
.ps .pick button { min-height: 44px; padding: 0 14px; border: 1px solid #5d7ca3; border-radius: 6px; font-size: 15px; }
.ps .pick button[aria-pressed='true'] { background: #F9F7F7; color: #112D4E; border-color: #F9F7F7; font-weight: 600; }
.ps .pick button:disabled { opacity: .45; cursor: default; }
.ps .menu { position: relative; }
.ps .menu > div { position: absolute; right: 0; top: 48px; z-index: 50; width: 220px; padding: 6px; border-radius: 8px; background: var(--card); color: var(--ink); box-shadow: 0 8px 30px rgb(0 0 0 / .3); }
.ps .menu > div button { display: block; width: 100%; border: 0; text-align: left; }
.ps .tabs { display: flex; overflow-x: auto; gap: 4px; margin-top: 10px; scrollbar-width: none; }
.ps .tabs button { flex: none; min-height: 48px; padding: 0 16px; border-bottom: 4px solid transparent; color: #DBE2EF; }
.ps .tabs [aria-current] { border-color: #F9F7F7; color: #fff; font-weight: 600; }
.ps .note { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 20px; background: var(--pan); font-size: 15px; }
.ps .ly { display: grid; grid-template-columns: 300px minmax(0, 1fr); background: linear-gradient(to right, var(--pan) 300px, transparent 0); }
.ps .pd { background: var(--pan); padding: 20px; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
.ps .pd h2 { font-weight: 600; font-size: 18px; margin-bottom: 10px; }
.ps .pd .open { display: none; }
.ps .v { padding: 9px 0 9px 10px; margin-left: -13px; border-left: 3px solid transparent; }
.ps .v.ch { border-color: var(--sc); }
.ps .vr { display: flex; gap: 10px; align-items: center; justify-content: space-between; }
.ps .v label { font-size: 15px; line-height: 1.3; }
.ps .vn { flex: none; display: flex; align-items: center; gap: 3px; font-size: 15px; }
.ps .vn input { width: 84px; height: 36px; padding: 0 6px; text-align: right; font-size: 16px; border: 1px solid var(--line); border-radius: 5px; background: var(--card); appearance: textfield; }
.ps .vn input::-webkit-inner-spin-button { display: none; }
.ps .v input[type='range'] { display: block; width: 100%; height: 28px; accent-color: var(--base); }
.ps .vb { display: flex; justify-content: space-between; color: var(--mut); font-size: 13px; margin-top: -3px; }
.ps .vb button { min-width: 28px; min-height: 24px; text-decoration: underline; text-underline-offset: 3px; }
.ps .vi { margin-top: 6px; padding: 10px; border-radius: 6px; background: var(--card); font-size: 14px; }
.ps .vi select, .ps .vi input, .ps .v > select { width: 100%; height: 44px; margin-top: 4px; padding: 0 8px; font-size: 16px; border: 1px solid var(--line); border-radius: 5px; background: var(--card); color: var(--ink); }
.ps .more { min-height: 44px; font-weight: 600; text-decoration: underline; text-underline-offset: 4px; }
.ps .mn { padding: 28px clamp(16px, 3vw, 44px) 48px; max-width: 1180px; container-type: inline-size; }
.ps h1 { font-size: clamp(25px, 3.4cqi, 36px); font-weight: 700; line-height: 1.14; letter-spacing: -.02em; margin-bottom: 20px; text-wrap: balance; max-width: 26em; }
.ps .sts { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 14px 24px; margin-bottom: 22px; }
.ps .st { border-top: 3px solid var(--sc); padding-top: 8px; }
.ps .st span, .ps .st small { display: block; color: var(--mut); font-size: 14px; }
.ps .st b { display: block; font-size: 26px; font-weight: 700; letter-spacing: -.02em; line-height: 1.25; }
.ps .bad { color: var(--bad) !important; }
.ps .good { color: var(--good) !important; }
.ps .bx { background: var(--card); border-radius: 8px; padding: 18px 20px; margin-bottom: 20px; }
.ps .bx > header { display: flex; flex-wrap: wrap; gap: 4px 16px; justify-content: space-between; align-items: baseline; margin-bottom: 12px; }
.ps .bx > header h2 { font-size: 18px; font-weight: 700; }
.ps .key { font-size: 14px; color: var(--mut); }
.ps .key i { display: inline-block; width: 12px; height: 12px; border-radius: 2px; margin: 0 5px 0 10px; vertical-align: -1px; }
.ps i.b { background: var(--base); }
.ps i.s { background: var(--sc); }
.ps .two { display: grid; gap: 0 20px; }
@container (min-width: 720px) { .ps .two { grid-template-columns: 1fr 1fr; } }
.ps .cash { display: block; width: 100%; height: 360px; }
.ps .cash text { font-size: 13px; fill: var(--mut); }
.ps .dv { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 14px; padding: 13px 0; border-top: 1px solid var(--line); }
.ps .dv h3 { font-size: 16px; font-weight: 600; }
.ps .ef { text-align: right; font-size: 14px; line-height: 1.35; max-width: 190px; }
.ps .ef b, .ps .ef span { display: block; }
.ps .ef b { font-size: 16px; }
.ps .mu { color: var(--mut); }
.ps .bars { grid-column: 1 / -1; }
.ps .ln { display: flex; align-items: center; gap: 8px; height: 21px; }
.ps .ln i { height: 14px; min-width: 2px; border-radius: 0 3px 3px 0; }
.ps .ln i.neg { background-image: repeating-linear-gradient(45deg, transparent 0 4px, var(--card) 4px 6px); }
.ps .ln em { font-style: normal; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ps .dr { display: grid; grid-template-columns: minmax(72px, 30%) minmax(0, 1fr); gap: 12px; align-items: center; padding: 7px 0; font-size: 15px; }
.ps .need { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 14px; }
.ps .need span, .ps .need small { display: block; font-size: 14px; color: var(--mut); }
.ps .need b { font-size: 24px; font-weight: 700; }
.ps .tt { width: 100%; }
.ps .tt th, .ps .tt td { text-align: left; padding: 10px 8px 10px 0; border-top: 1px solid var(--line); }
.ps .tt th { border: 0; font-size: 14px; color: var(--mut); }
.ps .tt td + td, .ps .tt th + th { width: 90px; }
.ps .tt.wide td + td, .ps .tt.wide th + th { width: auto; }
.ps .wrap { overflow-x: auto; }
.ps .tt.pay { min-width: 560px; font-variant-numeric: tabular-nums; }
.ps .tt.pay td + td, .ps .tt.pay th + th { width: auto; text-align: right; }
.ps .tt.pay tbody tr:last-child td:last-child, .ps .tt.pay td:last-child { font-weight: 600; }
.ps .years { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
.ps .years button { min-height: 44px; padding: 0 16px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); }
.ps .years button[aria-pressed='true'] { background: #3F72AF; border-color: #3F72AF; color: #fff; font-weight: 600; }
.ps .tg { font-weight: 600; color: var(--good); }
.ps .tg.no { color: #fff; background: #B3341F; border-radius: 4px; padding: 3px 9px; }
.ps .bx ul { list-style: disc; padding-left: 20px; }
.ps .bx li { padding: 4px 0; }
.ps .nt { color: var(--mut); font-size: 14px; max-width: 70ch; margin-bottom: 20px; }
.ps .btn { min-height: 46px; padding: 0 20px; border-radius: 6px; background: #3F72AF; color: #fff; font-weight: 600; }
.ps .full { margin-bottom: 20px; }
.ps .full > summary { min-height: 44px; display: flex; align-items: center; font-weight: 600; cursor: pointer; text-decoration: underline; text-underline-offset: 4px; }
.ps .full > div { overflow-x: auto; }
@media (max-width: 859px) {
  .ps .ly { grid-template-columns: minmax(0, 1fr); background: none; }
  .ps .pd { position: static; height: auto; padding: 6px 20px; }
  .ps .pd h2 { display: none; }
  .ps .pd .open { display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 44px; font-size: 18px; font-weight: 600; }
  .ps .pd .open span { font-size: 16px; text-decoration: underline; text-underline-offset: 4px; }
  .ps .pd.shut > div { display: none; }
  .ps .v { margin-left: 0; }
  .ps .mn { padding-top: 22px; }
  .ps .bx { padding: 16px; }
}
````

### `src/pages/parts.tsx`

````tsx
import React, { useEffect, useRef, useState } from 'react';
import type { Inputs } from '../engine.ts';
import { moneyRunsOut } from '../utils/driverComparison.ts';
import type { Result } from '../utils/pageFigures.ts';
import { YEARS } from '../utils/pageFigures.ts';

// Short money: RM35.51, RM4,521, RM292k, RM1.59m
export function rm(n: number): string {
  const a = Math.abs(n);
  const t = a >= 999500 ? `${(a / 1e6).toFixed(2)}m` : a >= 9950 ? `${Math.round(a / 1e3)}k`
    : a < 100 && a % 1 > 0.004 ? a.toFixed(2) : Math.round(a).toLocaleString('en');
  return `${n < 0 && !/^0(\.00)?$/.test(t) ? '\u2212' : ''}RM${t}`;
}
export const num = (n: number) => Math.round(n).toLocaleString('en');

export const Stat: React.FC<{ label: string; value: string; base: string; bad?: boolean }> = ({ label, value, base, bad }) => (
  <div className="st"><span>{label}</span><b className={bad ? 'bad' : ''}>{value}</b><small>Base: {base}</small></div>
);

export const Box: React.FC<{ title: string; legend?: boolean; children: React.ReactNode }> = ({ title, legend = true, children }) => (
  <section className="bx">
    <header>
      <h2>{title}</h2>
      {legend && <p className="key"><i className="b" />Base <i className="s" />Scenario</p>}
    </header>
    {children}
  </section>
);

export const Bar: React.FC<{ kind: 'b' | 's'; value: number; max: number; text: string }> = ({ kind, value, max, text }) => (
  <div className="ln">
    <i className={`${kind} ${value < 0 ? 'neg' : ''}`} style={{ width: `${(Math.abs(value) / max) * 72}%` }} />
    <em><span className="sr">{kind === 'b' ? 'Base: ' : 'Scenario: '}</span>{text}</em>
  </div>
);

export type PairRow = [label: string, base: number, scenario: number];
export const Pairs: React.FC<{ rows: PairRow[]; format: (n: number) => string }> = ({ rows, format }) => {
  const max = Math.max(...rows.flatMap((r) => [Math.abs(r[1]), Math.abs(r[2])]), 1e-9);
  return (
    <div>
      {rows.map(([label, b, s]) => (
        <div className="dr" key={label}>
          <span>{label}</span>
          <div><Bar kind="b" value={b} max={max} text={format(b)} /><Bar kind="s" value={s} max={max} text={format(s)} /></div>
        </div>
      ))}
    </div>
  );
};
export const yearRows = (base: Result, scenario: Result, get: (r: Result, y: number) => number): PairRow[] =>
  YEARS.map((y) => [`Year ${y}`, get(base, y), get(scenario, y)]);

// Total cash by month for base and scenario, with the money committed as a dashed line
export const CashChart: React.FC<{ base: Result; scenario: Result; inputs: Inputs }> = ({ base, scenario, inputs }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 360, x0 = 58, x1 = W - 16, y0 = 12, y1 = H - 28;
  const limit = -inputs.funding;
  const values = [...base.months, ...scenario.months].map((m) => m.cumulative);
  const low = Math.min(...values, limit), high = Math.max(...values, 0), span = high - low || 1;
  const lo = low - span * 0.07, hi = high + span * 0.07;
  const first = Math.min(base.months[0].m, scenario.months[0].m);
  const X = (m: number) => x0 + ((m - first) / (60 - first)) * (x1 - x0);
  const Y = (v: number) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0);
  const step = [1e5, 25e4, 5e5, 1e6, 25e5, 5e6, 1e7, 25e6].find((t) => span / t <= 5) ?? 1e8;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
  const path = (r: Result) => `M${r.months.map((m) => `${X(m.m)},${Y(m.cumulative)}`).join('L')}`;
  const out = moneyRunsOut(scenario, inputs.funding);
  return (
    <svg ref={ref} className="cash" role="img" aria-label="Total cash by month, base and scenario">
      {W > 0 && (
        <>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x0} x2={x1} y1={Y(t)} y2={Y(t)} stroke="var(--line)" strokeWidth={t === 0 ? 2 : 1} />
              <text x={x0 - 8} y={Y(t) + 4} textAnchor="end">{t === 0 ? '0' : rm(t).replace('RM', '').replace('.00m', 'm').replace(/0m$/, 'm')}</text>
            </g>
          ))}
          {(W < 480 ? [1, 24, 60] : [1, 12, 24, 36, 48, 60]).map((m) => (
            <text key={m} x={X(m)} y={H - 6} textAnchor={m === 60 ? 'end' : m === 1 ? 'start' : 'middle'}>{m === 1 ? 'Launch' : `Month ${m}`}</text>
          ))}
          <line x1={x0} x2={x1} y1={Y(limit)} y2={Y(limit)} stroke="var(--bad)" strokeWidth="2" strokeDasharray="6 5" />
          <text x={x1} y={Y(limit) - 7} textAnchor="end" style={{ fill: 'var(--bad)', fontWeight: 600 }}>{rm(inputs.funding)} spent</text>
          <path d={path(base)} fill="none" stroke="var(--base)" strokeWidth="3" />
          <path d={path(scenario)} fill="none" stroke="var(--sc)" strokeWidth="3.5" />
          {out !== null && (
            <>
              <circle cx={X(out)} cy={Y(limit)} r="6" fill="var(--bad)" />
              <text x={Math.max(X(out), x0 + 180)} y={Y(limit) + 22} textAnchor="end" style={{ fill: 'var(--bad)', fontWeight: 700, fontSize: 14 }}>
                {out > 0 ? `Money gone in month ${out}` : 'Money gone before launch'}
              </text>
            </>
          )}
        </>
      )}
    </svg>
  );
};
````

### `src/pages/pages.tsx`

````tsx
import React, { useState } from 'react';
import type { Inputs, Month } from '../engine.ts';
import { partnerGroups, partnerPay, simulate } from '../engine.ts';
import type { RiskResult } from '../types.ts';
import type { PageId } from '../constants/pageInputs.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { compareDrivers, moneyRunsOut } from '../utils/driverComparison.ts';
import { checkViabilityTests } from '../utils/viability.ts';
import { at, bookingFeeNeeded, capacity, monthlyAverage, patientSplit, payouts, runningCosts, total, visitMargin, yearTotal, YEARS } from '../utils/pageFigures.ts';
import type { Result } from '../utils/pageFigures.ts';
import { MilestonesTable } from '../components/MilestonesTable.tsx';
import { ProviderWorkTable } from '../components/ProviderWorkTable.tsx';
import { FiveYearTable } from '../components/FiveYearTable.tsx';
import { RiskSimulation } from '../components/RiskSimulation.tsx';
import { Bar, Box, CashChart, num, Pairs, rm, Stat, yearRows } from './parts.tsx';
import type { PairRow } from './parts.tsx';

export interface PageProps {
  inputs: Inputs;
  base: Result;
  scenario: Result;
  name: string; // "Cautious case", "Your scenario"
  risk: RiskResult | null;
  baseRisk: RiskResult | null;
  uncertaintyId: string;
  onUncertainty: (id: string) => void;
}

const B = BASE_INPUTS;
const lasts = (m: number | null) => (m === null ? 'All 5 years' : m < 1 ? 'Before launch' : `Month ${m}`);
const profit = (m: number | null) => (m === null ? 'Never' : `Month ${m}`);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const Full: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <details className="full"><summary>See the full table</summary><div>{children}</div></details>
);

const Drivers: React.FC<PageProps> = ({ inputs, name }) => {
  const { base, scenario, rows, others, othersEffect } = compareDrivers(B, inputs);
  const out = moneyRunsOut(scenario, inputs.funding), be = scenario.breakEvenMonth;
  const finding = out !== null
    ? `the money runs out ${out < 1 ? 'before launch' : `in month ${out}`}, ${be === null ? 'with no lasting profit' : be >= out ? `before lasting profit arrives in month ${be}` : `after lasting profit starts in month ${be}`}`
    : be === null ? 'the money lasts, but there is no lasting profit' : `lasting profit from month ${be}, within the money available`;
  const show = (format: string, v: number) =>
    format === 'money' ? rm(v) : format === 'percent' ? `${+v.toFixed(1)}%` : format === 'decimal' ? v.toFixed(1) : num(v);
  const amount = (n: number) => rm(Math.abs(n));
  const card = (group: 'revenue' | 'cost') => rows.filter((r) => r.group === group).map((r) => {
    const max = Math.max(r.base, r.scenario, 1e-9);
    return (
      <div className="dv" key={r.id}>
        <h3>{r.label}</h3>
        <div className="ef">
          {!r.changed ? <span className="mu">Not changed. 10% {r.group === 'revenue' || r.id === 'marketing' ? 'lower' : 'higher'} {Math.abs(r.tenPercentWorse) < 500 ? 'changes little' : `${r.tenPercentWorse < 0 ? 'costs' : 'saves'} ${amount(r.tenPercentWorse)}`}</span>
            : Math.abs(r.effect) < 500 ? <span className="mu">Little effect on its own</span>
            : <b className={r.effect < 0 ? 'bad' : 'good'}>{amount(r.effect)} {r.effect < 0 ? 'less' : 'more'}</b>}
          {r.changed && r.lastingProfitMoved && (
            <span className={r.lastingProfit === null || r.lastingProfit > (base.breakEvenMonth ?? 61) ? 'bad' : 'good'}>
              Lasting profit: {profit(r.lastingProfit).toLowerCase()}
            </span>
          )}
        </div>
        <div className="bars">
          <Bar kind="b" value={r.base} max={max} text={show(r.format, r.base)} />
          <Bar kind="s" value={r.scenario} max={max} text={show(r.format, r.scenario)} />
        </div>
      </div>
    );
  });
  return (
    <>
      <h1>{name}: {finding}</h1>
      <div className="sts">
        <Stat label="Money lasts" value={lasts(out)} base={lasts(moneyRunsOut(base, B.funding))} bad={out !== null} />
        <Stat label="Lasting monthly profit" value={profit(be)} base={profit(base.breakEvenMonth)} bad={be === null} />
        <Stat label="Funding needed" value={rm(scenario.fundingNeeded)} base={rm(base.fundingNeeded)} bad={scenario.fundingNeeded > inputs.funding} />
        <Stat label="Cash after 5 years" value={rm(scenario.fiveYearCash)} base={rm(base.fiveYearCash)} bad={scenario.fiveYearCash < 0} />
      </div>
      <div className="two">
        <Box title="Revenue drivers">{card('revenue')}</Box>
        <Box title="Cost drivers">{card('cost')}</Box>
      </div>
      <p className="nt">
        Amounts show the change in five-year cash if only that driver moved from base. Together, drivers can add up to more or less.
        {others.length > 0 && ` ${others.length} other changed setting${others.length > 1 ? 's' : ''}: ${Math.abs(othersEffect) < 500 ? 'little effect' : `${amount(othersEffect)} ${othersEffect < 0 ? 'less' : 'more'}`}.`}
      </p>
    </>
  );
};

const BASE_NEED = bookingFeeNeeded(B);
const FEES = [25, 50, 75, 100, 125, 150];
const cashAt = (s: Inputs, bookingFee: number) => simulate({ ...s, bookingFee }).fiveYearCash;
const BASE_BY_FEE = FEES.map((f) => cashAt(B, f));

const Price: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const need = bookingFeeNeeded(inputs);
  const byFee = FEES.map((f, i): PairRow => [`RM${f}`, BASE_BY_FEE[i], cashAt(inputs, f)]);
  const a = patientSplit(base), c = patientSplit(scenario), m = visitMargin(B, base), n = visitMargin(inputs, scenario);
  const kept = scenario.keptPerVisit, u = scenario.unit;
  const split: PairRow[] = [
    ['Paid directly to the nurse or doctor', a.direct, c.direct],
    ['Their share of the booking fee', a.provider, c.provider],
    ['UNICSMED\u2019s admin charge', a.unicsmed, c.unicsmed],
  ];
  const margin: PairRow[] = [
    ['Admin charge', m.charge, n.charge],
    ['Margin on dressings', m.dressings, n.dressings],
    ['Forfeited booking fees', m.forfeits, n.forfeits],
    ['Payment fees and refunds', m.payment + m.refunds, n.payment + n.refunds],
    ['Messages and insurance', m.messages, n.messages],
    ['UNICSMED keeps', base.keptPerVisit, kept],
  ];
  return (
    <>
      <h1>UNICSMED {kept < 0 ? `loses ${rm(-kept)}` : `keeps ${rm(kept)}`} a visit from a {rm(u.booking)} booking fee</h1>
      <div className="sts">
        <Stat label="Paid online" value={rm(u.booking)} base={rm(base.unit.booking)} />
        <Stat label="Admin charge per nurse visit" value={rm(scenario.kinds.nurse.commission)} base={rm(base.kinds.nurse.commission)} />
        <Stat label="Kept after visit costs" value={rm(kept)} base={rm(base.keptPerVisit)} bad={kept < 0} />
        <Stat label="Booking fee needed to get the money back" value={need === null ? 'Over RM300' : rm(need)} base={BASE_NEED === null ? 'Over RM300' : rm(BASE_NEED)} bad={need === null || need > inputs.bookingFee} />
      </div>
      <Box title={`Where the patient’s ${rm(u.patientPays)} goes`}><Pairs rows={split} format={rm} /></Box>
      <Box title="What UNICSMED makes on a visit"><Pairs rows={margin} format={rm} /></Box>
      <Box title="Cash after 5 years at each booking fee"><Pairs rows={byFee} format={rm} /></Box>
    </>
  );
};

const Patients: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const times = scenario.patientValue / Math.max(1, inputs.patientCost), baseTimes = base.patientValue / B.patientCost;
  return (
    <>
      <h1>Each patient earns {times.toFixed(1)} times what it costs to win one</h1>
      <div className="sts">
        <Stat label="Earned per patient" value={rm(scenario.patientValue)} base={rm(base.patientValue)} bad={scenario.patientValue < 0} />
        <Stat label="Cost per new patient" value={rm(inputs.patientCost)} base={rm(B.patientCost)} />
        <Stat label="Times earned back" value={times.toFixed(1)} base={`${baseTimes.toFixed(1)}, aim for 3`} bad={times < 3} />
      </div>
      <div className="two">
        <Box title="New patients a month"><Pairs rows={yearRows(base, scenario, (r, y) => monthlyAverage(r, 'newPatients', y))} format={num} /></Box>
        <Box title="Visits a month"><Pairs rows={yearRows(base, scenario, (r, y) => monthlyAverage(r, 'visits', y))} format={num} /></Box>
      </div>
      <Box title="Scenario visits against visits needed to break even" legend={false}>
        <div className="need">
          {YEARS.map((y) => {
            const visits = monthlyAverage(scenario, 'visits', y), need = scenario.breakEvenVisits[y - 1];
            return (
              <div key={y}>
                <span>Year {y}</span>
                <b className={need !== null && visits >= need ? 'good' : 'bad'}>{num(visits)}</b>
                <small>{need === null ? 'Cannot break even' : `Needs ${num(need)}`}</small>
              </div>
            );
          })}
        </div>
      </Box>
      <Full><MilestonesTable result={scenario} /></Full>
    </>
  );
};

const Nurses: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const lost = scenario.lostPct, earns = at(scenario, 12).ftEarnings;
  return (
    <>
      <h1>{lost < 0.05 ? 'Enough nurses and doctors for every visit' : `${lost.toFixed(1)}% of visits are lost because nobody is free`}</h1>
      <div className="sts">
        <Stat label="Visits lost" value={`${Math.abs(lost).toFixed(1)}%`} base={`${Math.abs(base.lostPct).toFixed(1)}%`} bad={lost > 5} />
        <Stat label="Full-time nurse earns, month 12" value={rm(earns)} base={rm(at(base, 12).ftEarnings)} bad={earns < inputs.ftIncome} />
        <Stat label="Subscriptions, 5 years" value={rm(total(scenario, 'subscriptions'))} base={rm(total(base, 'subscriptions'))} />
      </div>
      <Box title="Patients a provider can see" legend={false}>
        <div className="need">
          {capacity(inputs, scenario).map((c) => (
            <div key={c.name}>
              <span>{c.name}</span>
              <b>{num(c.perDay * c.days)} a month</b>
              <small>{c.perDay} a day, {c.days} days. {pct(c.booked)} booked in month 12</small>
            </div>
          ))}
        </div>
      </Box>
      <div className="two">
        <Box title="Nurses working at year end"><Pairs rows={yearRows(base, scenario, (r, y) => at(r, 12 * y).ft + at(r, 12 * y).pt)} format={num} /></Box>
        <Box title="Full-time nurses’ time booked at year end"><Pairs rows={yearRows(base, scenario, (r, y) => at(r, 12 * y).ftBooked)} format={pct} /></Box>
      </div>
      <Full><ProviderWorkTable inputs={inputs} result={scenario} /></Full>
    </>
  );
};

// The base commission plan, used with every other scenario setting, so that only the plan differs
const basePlan = (s: Inputs): Inputs => ({
  ...s, commissionPerSubscriber: B.commissionPerSubscriber, tier1Pay: B.tier1Pay, tier2Pay: B.tier2Pay, tier3Pay: B.tier3Pay,
  tier1From: B.tier1From, tier2From: B.tier2From, tier3From: B.tier3From,
});
const Partners: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  if (!inputs.affiliates) return <h1>The partner programme is off</h1>;
  const cost = total(scenario, 'affiliate'), brings = total(scenario, 'partnerSubscribers') * inputs.subscription;
  const baseCost = total(base, 'affiliate'), baseBrings = total(base, 'partnerSubscribers') * B.subscription;
  const m = at(scenario, 60), groups = partnerGroups(inputs, m.partners, m.partnerSubscribers);
  const old = basePlan(inputs);
  const pay: PairRow[] = [...new Set([inputs.tier1From, inputs.tier2From - 1, inputs.tier2From, inputs.tier3From - 1, inputs.tier3From, 100])]
    .filter((n) => n > 0).sort((a, b) => a - b).map((n) => [`${n} subscribers`, partnerPay(old, n).pay, partnerPay(inputs, n).pay]);
  const cash: PairRow[] = [0.2, 0.5, 1, 2].map((n) =>
    [`${n} a month each`, simulate({ ...old, nursesPerPartner: n }).fiveYearCash, simulate({ ...inputs, nursesPerPartner: n }).fiveYearCash]);
  return (
    <>
      <h1>Partners earn {rm(cost)} over five years from the {rm(brings)} their people pay in subscriptions</h1>
      <div className="sts">
        <Stat label="Paid to partners, 5 years" value={rm(cost)} base={rm(baseCost)} />
        <Stat label="Subscriptions from their people" value={rm(brings)} base={rm(baseBrings)} />
        <Stat label="Share of those subscriptions" value={pct(brings ? cost / brings : 0)} base={pct(baseBrings ? baseCost / baseBrings : 0)} />
      </div>
      <Box title="What one partner earns a month"><Pairs rows={pay} format={rm} /></Box>
      <Box title="Cash after 5 years, by nurses each partner brings"><Pairs rows={cash} format={rm} /></Box>
      <p className="nt">Both charts change only the commission plan. Every other setting is the scenario’s.</p>
      <Box title="Scenario partners in month 60" legend={false}>
        <div className="need">
          {(['Most active', 'Middle', 'Least active'] as const).map((n, i) => (
            <div key={n}>
              <span>{n}: {groups[i].count.toFixed(1)} partners</span>
              <b>{rm(groups[i].pay)} a month</b>
              <small>{num(groups[i].each)} subscribers each, {groups[i].tier ? `Tier ${groups[i].tier}` : 'below Tier 1'}</small>
            </div>
          ))}
        </div>
      </Box>
    </>
  );
};

const Payouts: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const [year, setYear] = useState(1);
  const end = at(scenario, 12 * year), baseEnd = at(base, 12 * year), p = payouts(end), b = payouts(baseEnd);
  const rows = scenario.months.filter((m) => m.m > 12 * (year - 1) && m.m <= 12 * year);
  const sum = (k: keyof ReturnType<typeof payouts>) => rows.reduce((a, m) => a + payouts(m)[k], 0);
  const k = scenario.kinds;
  const people = [
    { name: 'Full-time nurse', visits: end.ft > 0 ? end.ftVisits / end.ft : 0, unit: k.nurse, earns: end.ftEarnings },
    { name: 'Part-time nurse', visits: end.pt > 0 ? end.ptVisits / end.pt : 0, unit: k.nurse, earns: end.ptEarnings },
    { name: 'Doctor', visits: end.doctors > 0 ? end.docVisits / end.doctors : 0, unit: k.doctor, earns: end.docEarnings },
  ];
  return (
    <>
      <h1>In month {12 * year}, UNICSMED pays out {rm(p.all)} to nurses, doctors and partners</h1>
      <div className="sts">
        <Stat label="To nurses" value={rm(p.ft + p.pt)} base={rm(b.ft + b.pt)} />
        <Stat label="To doctors" value={rm(p.doctors)} base={rm(b.doctors)} />
        <Stat label="To partners" value={rm(p.partners)} base={rm(b.partners)} />
        <Stat label="All payouts" value={rm(p.all)} base={rm(b.all)} />
      </div>
      <div className="years" role="group" aria-label="Year shown">
        {YEARS.map((y) => <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>Year {y}</button>)}
      </div>
      <Box title={`What UNICSMED pays out each month, year ${year}`} legend={false}>
        <div className="wrap">
          <table className="tt pay">
            <thead><tr><th>Month</th><th>Full-time nurses</th><th>Part-time nurses</th><th>Doctors</th><th>Partners</th><th>Total</th></tr></thead>
            <tbody>
              {rows.map((m) => {
                const x = payouts(m);
                return <tr key={m.m}><td>{m.m}</td>{[x.ft, x.pt, x.doctors, x.partners, x.all].map((v, i) => <td key={i}>RM{num(v)}</td>)}</tr>;
              })}
              <tr><td>Year {year}</td>{(['ft', 'pt', 'doctors', 'partners', 'all'] as const).map((c) => <td key={c}>RM{num(sum(c))}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </Box>
      <Box title={`What each one receives on average in month ${12 * year}`} legend={false}>
        <div className="wrap">
          <table className="tt pay">
            <thead><tr><th>Who</th><th>Visits</th><th>Direct from patients</th><th>From UNICSMED</th><th>Subscription</th><th>Earns</th></tr></thead>
            <tbody>
              {people.map((x) => (
                <tr key={x.name}>
                  <td>{x.name}</td><td>{num(x.visits)}</td><td>RM{num(x.visits * (x.unit.direct - inputs.consumables))}</td><td>RM{num(x.visits * x.unit.payout)}</td>
                  <td>{'\u2212'}RM{num(inputs.subscription)}</td><td>{x.earns < 0 ? '\u2212' : ''}RM{num(Math.abs(x.earns))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Box>
      <p className="nt">Nurses and doctors get their share of each booking fee. Money for dressings is left out of their earnings.</p>
    </>
  );
};

const COST_TYPES: [keyof Month, string][] = [
  ['team', 'Team and extra staff'], ['patientMarketing', 'Patient marketing'], ['affiliate', 'Partner commission'],
  ['other', 'Insurance, accounting, security'], ['office', 'Office'], ['nurseMarketing', 'Nurse recruitment'], ['hosting', 'Hosting and software'],
];
const Costs: React.FC<PageProps> = ({ base, scenario }) => {
  const y1 = runningCosts(scenario, 1), y3 = runningCosts(scenario, 3), need = scenario.breakEvenVisits[2], baseNeed = base.breakEvenVisits[2];
  const types = COST_TYPES.map(([key, label]): PairRow => [label, total(base, key), total(scenario, key)])
    .filter((r) => r[1] || r[2]).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <h1>Running costs {y3 >= y1 ? 'rise' : 'fall'} from {rm(y1)} a month in year 1 to {rm(y3)} in year 3</h1>
      <div className="sts">
        <Stat label="Running costs a month, year 1" value={rm(y1)} base={rm(runningCosts(base, 1))} />
        <Stat label="Running costs a month, year 3" value={rm(y3)} base={rm(runningCosts(base, 3))} />
        <Stat label="Visits a month to break even, year 3" value={need === null ? 'Cannot' : num(need)} base={baseNeed === null ? 'Cannot' : num(baseNeed)} bad={need === null} />
      </div>
      <div className="two">
        <Box title="Running costs a month"><Pairs rows={yearRows(base, scenario, runningCosts)} format={rm} /></Box>
        <Box title="Five-year total by type"><Pairs rows={types} format={rm} /></Box>
      </div>
    </>
  );
};

const Cash: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const out = moneyRunsOut(scenario, inputs.funding), gap = inputs.funding - scenario.fundingNeeded;
  const rows: PairRow[] = [['Before launch', total(base, 'net', -99, 0), total(scenario, 'net', -99, 0)], ...yearRows(base, scenario, (r, y) => yearTotal(r, 'net', y))];
  return (
    <>
      <h1>{rm(inputs.funding)} {gap >= 0 ? `covers the plan, with ${rm(gap)} to spare` : `falls short by ${rm(-gap)}`}</h1>
      <div className="sts">
        <Stat label="Funding needed" value={rm(scenario.fundingNeeded)} base={rm(base.fundingNeeded)} bad={gap < 0} />
        <Stat label="Money lasts" value={lasts(out)} base={lasts(moneyRunsOut(base, B.funding))} bad={out !== null} />
        <Stat label="Money back" value={scenario.paybackMonth === null ? 'Not in 5 years' : `Month ${scenario.paybackMonth}`} base={base.paybackMonth === null ? 'Not in 5 years' : `Month ${base.paybackMonth}`} bad={scenario.paybackMonth === null} />
      </div>
      <Box title="Cash over five years"><CashChart base={base} scenario={scenario} inputs={inputs} /></Box>
      <Box title="Result each year, before tax"><Pairs rows={rows} format={rm} /></Box>
      <Full><FiveYearTable inputs={inputs} result={scenario} /></Full>
    </>
  );
};

const Verdict: React.FC<PageProps> = ({ inputs, base, scenario, risk, baseRisk, uncertaintyId, onUncertainty }) => {
  const s = checkViabilityTests(inputs, scenario), b = checkViabilityTests(B, base);
  const names = ['Each visit makes money', 'A patient earns 3 times its cost', 'Lasting profit by month 36', 'Funding covers the lowest point',
    `Beats ${inputs.requiredReturnPct}% a year`, 'Providers are paid enough', 'Full-time nurses can earn a living', 'Enough providers'];
  const chance = (r: RiskResult | null) => r?.positiveChanceText.split(' chance')[0] ?? 'Calculating';
  const tag = (ok: boolean) => <td><span className={ok ? 'tg' : 'tg no'}>{ok ? 'Pass' : 'Fail'}</span></td>;
  return (
    <>
      <h1>{s.verdict}: {s.passCount} of 8 tests pass</h1>
      <div className="sts">
        <Stat label="Scenario verdict" value={s.verdict} base={b.verdict} bad={s.verdict === 'Not viable as set'} />
        <Stat label="Chance of getting the money back" value={chance(risk)} base={chance(baseRisk)} bad={risk !== null && risk.positiveChance < 50} />
        <Stat label="Tests passed" value={`${s.passCount} of 8`} base={`${b.passCount} of 8`} bad={!s.allPassed} />
      </div>
      <Box title="The eight tests" legend={false}>
        <table className="tt">
          <thead><tr><th>Test</th><th>Base</th><th>Scenario</th></tr></thead>
          <tbody>{names.map((n, i) => <tr key={n}><td>{n}</td>{tag(b.allTests[i].passed)}{tag(s.allTests[i].passed)}</tr>)}</tbody>
        </table>
      </Box>
      <Box title="Ask a lawyer before spending" legend={false}>
        <ul>
          <li>Does UNICSMED need a licence under Act 586?</li>
          <li>Can freelance nurses hold a valid practising certificate?</li>
          <li>Does paying partners to recruit need an agency licence?</li>
        </ul>
      </Box>
      <details className="full"><summary>See the range</summary>
        <div><RiskSimulation riskData={risk} uncertaintyId={uncertaintyId} onChangeUncertainty={onUncertainty} /></div>
      </details>
    </>
  );
};

export const PAGES: { id: PageId; tab: string; panel: string; Page: React.FC<PageProps> }[] = [
  { id: 'drivers', tab: 'Profit drivers', panel: 'Key variables', Page: Drivers },
  { id: 'price', tab: 'Price', panel: 'Price variables', Page: Price },
  { id: 'patients', tab: 'Patients', panel: 'Patient variables', Page: Patients },
  { id: 'nurses', tab: 'Nurses', panel: 'Nurse variables', Page: Nurses },
  { id: 'partners', tab: 'Partners', panel: 'Commission plan', Page: Partners },
  { id: 'payouts', tab: 'Payouts', panel: 'Payout variables', Page: Payouts },
  { id: 'costs', tab: 'Costs', panel: 'Cost variables', Page: Costs },
  { id: 'cash', tab: 'Cash', panel: 'Funding variables', Page: Cash },
  { id: 'verdict', tab: 'Verdict', panel: 'Pass marks', Page: Verdict },
];
````

### `src/pages/EngineTests.tsx`

````tsx
import React from 'react';
import { partnerCommission, simulate } from '../engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS } from '../constants/presets.ts';
import { num } from './parts.tsx';

const preset = (id: string) => PRESET_SCENARIOS.find((p) => p.id === id)!.inputs;
// Five-year cash that the calculation must give for each case
const CASES = [
  { name: 'Cautious', inputs: preset('cautious'), cash: -2089173 },
  { name: 'Base case', inputs: BASE_INPUTS, cash: -1110254 },
  { name: 'Ambitious', inputs: preset('ambitious'), cash: 2691616 },
  { name: 'Booking fee RM100', inputs: { ...BASE_INPUTS, bookingFee: 100 }, cash: 798078 },
  { name: 'No subscription', inputs: { ...BASE_INPUTS, subscription: 0 }, cash: -1319347 },
];

export const EngineTests: React.FC = () => {
  const rows = CASES.map((c) => ({ name: `${c.name}: five-year cash`, want: c.cash, got: Math.round(simulate(c.inputs).fiveYearCash) }));
  rows.push({ name: 'Commission: 10 partners, 100 subscribers', want: 750, got: Math.round(partnerCommission(BASE_INPUTS, 10, 100)) });
  const ok = rows.filter((r) => Math.abs(r.got - r.want) <= 1).length;
  return (
    <>
      <h1>{ok} of {rows.length} engine tests pass</h1>
      <section className="bx">
        <table className="tt wide">
          <thead><tr><th>Test</th><th>Expected</th><th>Result</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => {
              const pass = Math.abs(r.got - r.want) <= 1;
              return <tr key={r.name}><td>{r.name}</td><td>RM{num(r.want)}</td><td>RM{num(r.got)}</td><td><span className={pass ? 'tg' : 'tg no'}>{pass ? 'Pass' : 'Fail'}</span></td></tr>;
            })}
          </tbody>
        </table>
      </section>
    </>
  );
};
````

### `src/components/layout/VariablePanel.tsx`

````tsx
import React, { useEffect, useRef, useState } from 'react';
import type { Inputs } from '../../engine.ts';
import type { AssumptionsMetadataMap, AssumptionSource } from '../../types.ts';
import type { PageId } from '../../constants/pageInputs.ts';
import { PAGE_INPUTS } from '../../constants/pageInputs.ts';
import { BASE_INPUTS, INPUT_CATEGORIES } from '../../constants/presets.ts';
import { rm } from '../../pages/parts.tsx';

type Key = keyof Inputs;
const FIELDS = Object.fromEntries(INPUT_CATEGORIES.flatMap((c) => c.fields).map((f) => [f.key, f]));
const CHOICES = Object.fromEntries(INPUT_CATEGORIES.flatMap((c) => c.choices ?? []).map((c) => [c.key, c]));

// On Profit drivers, one slider moves a whole group, as a percentage of base
const GROUPS: Partial<Record<Key, { label: string; keys: Key[] }>> = {
  patientBudgetY1: { label: 'Patient marketing budget', keys: ['patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'patientBudgetY4', 'patientBudgetY5'] },
  teamY1: { label: 'Core team pay', keys: ['teamY1', 'teamY2', 'teamY3', 'teamY4', 'teamY5'] },
};

// Short labels that make sense outside their old section
const LABELS: Partial<Record<Key, string>> = {
  patientCost: 'Cost per new patient', nurseCost: 'Cost per new nurse', doctorCost: 'Cost per new doctor', bookingFee: 'Booking fee',
  teamY1: 'Team pay a month, year 1', teamY2: 'Team pay a month, year 2', teamY3: 'Team pay a month, year 3', teamY4: 'Team pay a month, year 4', teamY5: 'Team pay a month, year 5',
  patientBudgetY1: 'Marketing a month, year 1', patientBudgetY2: 'Marketing a month, year 2', patientBudgetY3: 'Marketing a month, year 3', patientBudgetY4: 'Marketing a month, year 4', patientBudgetY5: 'Marketing a month, year 5',
  nurseBudgetEarly: 'Nurse recruitment a month, years 1 and 2', nurseBudgetLater: 'Nurse recruitment a month, years 3 to 5',
  visitsPerHire: 'Visits a month per extra staff member', hirePay: 'Extra staff pay a month', firstHireMonth: 'First extra hire, month', officeRent: 'Office rent a month', officeSetup: 'Office deposit and setup',
  freePatients: 'Unpaid new patients, month 1', maxPatients: 'Most new patients a month', boughtViaUnicsmedPct: 'Dressings bought through UNICSMED', ftIncome: 'Income a full-time nurse needs a month',
  ftStart: 'Full-time nurses at launch', ftLeavingPct: 'Full-time nurses leaving a month', ptStart: 'Part-time nurses at launch', ptLeavingPct: 'Part-time nurses leaving a month',
  subscription: 'Subscription a month per nurse or doctor', adminChargePct: 'Admin charge, share of booking fee', doctorChargePct: 'Doctor admin charge, share of booking fee',
  docStart: 'Doctors at launch', docJoining: 'Doctors joining a month', docLeavingPct: 'Doctors leaving a month',
};

interface Props {
  page: PageId;
  title: string;
  inputs: Inputs;
  onEdit: (next: Inputs, editId: number) => void; // one editId = one Undo step
  metadata: AssumptionsMetadataMap;
  onMetadata: (next: AssumptionsMetadataMap) => void;
}

interface FieldProps {
  id: string; label: string; unit: string; min: number; max: number; step: number; value: number; base: number;
  onChange: (v: number) => void; onStart: () => void; children?: React.ReactNode; info?: () => void;
}
const Field: React.FC<FieldProps> = ({ id, label, unit, min, max, step, value, base, onChange, onStart, children, info }) => {
  const [draft, setDraft] = useState<string | null>(null); // text while typing; used when the box is left or Enter is pressed
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) {
      const v = Math.min(max, Math.max(min, Number(draft)));
      if (v !== value) { onStart(); onChange(v); }
    }
    setDraft(null);
  };
  const baseText = unit === 'RM' ? rm(base) : unit === 'USD' ? `US$${base}` : `${base}${unit === '%' ? '%' : unit === 'MB' ? ' MB' : ''}`;
  return (
    <div className={Math.abs(value - base) > 1e-6 ? 'v ch' : 'v'}>
      <div className="vr">
        <label htmlFor={id}>{label}</label>
        <span className="vn">
          {unit === 'RM' ? 'RM' : unit === 'USD' ? 'US$' : ''}
          <input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} value={draft ?? value}
            onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
          {unit === '%' ? '%' : ''}
        </span>
      </div>
      <input type="range" aria-label={`${label}, slider`} min={min} max={max} step={step} value={value}
        onPointerDown={onStart} onKeyDown={onStart} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="vb"><span>Base: {baseText}</span>{info && <button type="button" onClick={info} aria-label={`Source and note for ${label}`}>i</button>}</div>
      {children}
    </div>
  );
};

export const VariablePanel: React.FC<Props> = ({ page, title, inputs, onEdit, metadata, onMetadata }) => {
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState(false); // small screens only
  const [infoKey, setInfoKey] = useState<Key | null>(null);
  const editId = useRef(0);
  const start = () => { editId.current += 1; };
  useEffect(() => { setMore(false); setInfoKey(null); setOpen(false); }, [page]);

  const set = (key: Key, v: number | boolean) => {
    const next = { ...inputs, [key]: v } as Inputs;
    // Basic and Advanced shares cannot pass 100% together; the rest is Specialist
    if (key === 'basicSharePct') next.advancedSharePct = Math.min(next.advancedSharePct, 100 - Number(v));
    if (key === 'advancedSharePct') next.basicSharePct = Math.min(next.basicSharePct, 100 - Number(v));
    onEdit(next, editId.current);
  };

  const control = (key: Key) => {
    const group = page === 'drivers' ? GROUPS[key] : undefined;
    if (group) {
      const sum = (s: Inputs) => group.keys.reduce((a, k) => a + Number(s[k]), 0);
      return (
        <Field key={key} id={`g-${key}`} label={group.label} unit="%" min={30} max={200} step={5} base={100}
          value={Math.round((sum(inputs) / sum(BASE_INPUTS)) * 1000) / 10} onStart={start}
          onChange={(v) => onEdit({ ...inputs, ...Object.fromEntries(group.keys.map((k) => [k, Math.round(Number(BASE_INPUTS[k]) * v) / 100])) } as Inputs, editId.current)} />
      );
    }
    const choice = CHOICES[key];
    if (choice) {
      return (
        <div key={key} className={inputs[key] === BASE_INPUTS[key] ? 'v' : 'v ch'}>
          <label htmlFor={`i-${key}`}>{choice.label}</label>
          <select id={`i-${key}`} value={choice.options.findIndex((o) => o.value === inputs[key])}
            onChange={(e) => { start(); set(key, choice.options[Number(e.target.value)].value); }}>
            {choice.options.map((o, i) => <option key={o.label} value={i}>{o.label}</option>)}
          </select>
        </div>
      );
    }
    const f = FIELDS[key];
    if (!f) return null;
    const meta = metadata[key] ?? { source: 'Estimate' as AssumptionSource, note: '' };
    return (
      <Field key={key} id={`i-${key}`} label={LABELS[key] ?? f.label} unit={f.unit} min={f.min} max={f.max} step={f.step}
        value={Number(inputs[key])} base={Number(BASE_INPUTS[key])} onStart={start} onChange={(v) => set(key, v)}
        info={() => setInfoKey(infoKey === key ? null : key)}>
        {infoKey === key && (
          <div className="vi">
            <label htmlFor={`s-${key}`}>Source</label>
            <select id={`s-${key}`} value={meta.source} onChange={(e) => onMetadata({ ...metadata, [key]: { ...meta, source: e.target.value as AssumptionSource } })}>
              {['Estimate', 'Quote received', 'Pilot result'].map((x) => <option key={x}>{x}</option>)}
            </select>
            <label htmlFor={`t-${key}`}>Note</label>
            <input id={`t-${key}`} value={meta.note} onChange={(e) => onMetadata({ ...metadata, [key]: { ...meta, note: e.target.value } })} />
          </div>
        )}
      </Field>
    );
  };

  const { visible, more: rest } = PAGE_INPUTS[page];
  return (
    <aside className={open ? 'pd' : 'pd shut'} aria-label={title}>
      <h2>{title}</h2>
      <button type="button" className="open" aria-expanded={open} onClick={() => setOpen(!open)}>{title}<span>{open ? 'Close' : 'Change'}</span></button>
      <div>
        {visible.map(control)}
        {rest.length > 0 && <button type="button" className="more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Fewer settings' : `More settings (${rest.length})`}</button>}
        {more && rest.map(control)}
      </div>
    </aside>
  );
};
````

### `src/components/layout/TopBar.tsx`

````tsx
import React, { useEffect, useRef, useState } from 'react';
import type { PageId } from '../../constants/pageInputs.ts';
import { PRESET_SCENARIOS } from '../../constants/presets.ts';
import { PAGES } from '../../pages/pages.tsx';

export type MenuItem = 'saved' | 'actuals' | 'excel' | 'pdf' | 'tests' | 'theme';
interface Props {
  page: PageId | null; // null on Saved scenarios, Actual results and Engine tests
  onPage: (page: PageId) => void;
  presetId: string;
  onPreset: (id: string) => void;
  onUndo: () => void;
  canUndo: boolean;
  dark: boolean;
  onMenu: (item: MenuItem) => void;
}
const ORDER = ['cautious', 'base', 'ambitious'];

export const TopBar: React.FC<Props> = ({ page, onPage, presetId, onPreset, onUndo, canUndo, dark, onMenu }) => {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, []);
  const items: [MenuItem, string][] = [['saved', 'Saved scenarios'], ['actuals', 'Actual results'], ['excel', 'Download Excel'], ['pdf', 'PDF report'], ['tests', 'Engine tests'], ['theme', dark ? 'Light mode' : 'Dark mode']];
  return (
    <div className="hd">
      <div className="hr">
        <strong>UNICSMED profit simulator</strong>
        <div className="pick">
          <span>Compare base with</span>
          {ORDER.map((id) => (
            <button key={id} type="button" aria-pressed={presetId === id} onClick={() => onPreset(id)}>
              {id === 'base' ? 'Same as base' : PRESET_SCENARIOS.find((p) => p.id === id)!.name}
            </button>
          ))}
          {presetId === 'custom' && <button type="button" aria-pressed="true">Your own</button>}
          <button type="button" onClick={onUndo} disabled={!canUndo}>Undo</button>
          <div className="menu" ref={menu}>
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>More</button>
            {open && <div>{items.map(([id, label]) => <button key={id} type="button" onClick={() => { setOpen(false); onMenu(id); }}>{label}</button>)}</div>}
          </div>
        </div>
      </div>
      <nav className="tabs" aria-label="Pages">
        {PAGES.map((p) => <button key={p.id} type="button" aria-current={p.id === page ? 'page' : undefined} onClick={() => onPage(p.id)}>{p.tab}</button>)}
      </nav>
    </div>
  );
};
````

### `src/App.tsx`

````tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './simulator.css';
import type { Inputs } from './engine.ts';
import { simulate } from './engine.ts';
import type { ActualMonthData, AssumptionsMetadataMap, RiskResult, SavedScenario } from './types.ts';
import type { PageId } from './constants/pageInputs.ts';
import { BASE_INPUTS, PRESET_SCENARIOS } from './constants/presets.ts';
import {
  hasStoredInputs, loadStoredActuals, loadStoredAssumptionsMetadata, loadStoredInputs, loadStoredScenarios, loadStoredTheme, MIGRATION_NOTICE_MESSAGE,
  sanitizeInputs, saveStoredActuals, saveStoredAssumptionsMetadata, saveStoredInputs, saveStoredScenarios, saveStoredTheme,
} from './utils/storage.ts';
import { exportSimulatorToExcel } from './utils/excelExport.ts';
import { runRiskSimulation } from './utils/risk.ts';
import { TopBar } from './components/layout/TopBar.tsx';
import type { MenuItem } from './components/layout/TopBar.tsx';
import { VariablePanel } from './components/layout/VariablePanel.tsx';
import { UNCERTAINTY_LEVELS } from './components/RiskSimulation.tsx';
import { ScenarioCompare } from './components/ScenarioCompare.tsx';
import { ActualResultsTracker } from './components/ActualResultsTracker.tsx';
import { DirectorReportModal } from './components/DirectorReportModal.tsx';
import { PAGES } from './pages/pages.tsx';
import { EngineTests } from './pages/EngineTests.tsx';

type View = PageId | 'saved' | 'actuals' | 'tests';
const VIEWS: View[] = [...PAGES.map((p) => p.id), 'saved', 'actuals', 'tests'];
const viewFromAddress = (): View => VIEWS.find((v) => `#${v}` === window.location.hash) ?? 'drivers';

const same = (a: Inputs, b: Inputs) => (Object.keys(BASE_INPUTS) as (keyof Inputs)[]).every((k) => a[k] === b[k]);
const presetOf = (s: Inputs) => PRESET_SCENARIOS.find((p) => same(p.inputs, s))?.id ?? 'custom';
const FIRST = PRESET_SCENARIOS.find((p) => p.id === 'ambitious')!.inputs;
const BASE_RESULT = simulate(BASE_INPUTS);

// Saved work from this browser, read once. A first visit starts on the Ambitious case, which shows what profit takes
function readSaved() {
  const stored = hasStoredInputs() ? loadStoredInputs() : { inputs: FIRST, wasMigrated: false };
  if (stored.wasMigrated) saveStoredInputs(stored.inputs); // show the notice once
  const scenarios = loadStoredScenarios();
  return { inputs: stored.inputs, scenarios: scenarios.scenarios, migrated: stored.wasMigrated || scenarios.wasAnyMigrated };
}

export default function App() {
  const [saved] = useState(readSaved);
  const [inputs, setInputs] = useState<Inputs>(saved.inputs);
  const [history, setHistory] = useState<Inputs[]>([]);
  const [scenarios, setScenarios] = useState<SavedScenario[]>(saved.scenarios);
  const [metadata, setMetadata] = useState<AssumptionsMetadataMap>(loadStoredAssumptionsMetadata);
  const [actuals, setActuals] = useState<ActualMonthData[]>(loadStoredActuals);
  const [dark, setDark] = useState(() => loadStoredTheme() === 'dark');
  const [notice, setNotice] = useState(saved.migrated);
  const [view, setView] = useState<View>(viewFromAddress);
  const [pdf, setPdf] = useState(false);
  const [uncertaintyId, setUncertaintyId] = useState('informed');
  const [risk, setRisk] = useState<RiskResult | null>(null);
  const [baseRisk, setBaseRisk] = useState<RiskResult | null>(null);
  const lastEdit = useRef(0);

  const result = useMemo(() => simulate(inputs), [inputs]);
  const level = UNCERTAINTY_LEVELS.find((l) => l.id === uncertaintyId) ?? UNCERTAINTY_LEVELS[1];
  const presetId = presetOf(inputs);
  const presetName = PRESET_SCENARIOS.find((p) => p.id === presetId)?.name;
  const name = presetId === 'custom' ? 'Your scenario' : presetId === 'base' ? 'Base case' : `${presetName} case`;

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  useEffect(() => {
    const follow = () => { setView(viewFromAddress()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  // The risk simulation runs in the background, and only while its result is on screen
  const needRisk = view === 'verdict' || pdf;
  useEffect(() => { setRisk(null); }, [inputs, level]);
  useEffect(() => { setBaseRisk(null); }, [level]);
  useEffect(() => {
    if (!needRisk) return;
    let worker: Worker | null = null;
    const timer = setTimeout(() => {
      worker = new Worker(new URL('./workers/risk.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; result?: RiskResult }>) => {
        if (e.data.result) (e.data.id === 1 ? setRisk : setBaseRisk)(e.data.result);
      };
      worker.postMessage({ id: 1, inputs, multiplier: level.multiplier, count: 2000 });
      worker.postMessage({ id: 2, inputs: BASE_INPUTS, multiplier: level.multiplier, count: 2000 });
    }, 150);
    return () => { clearTimeout(timer); worker?.terminate(); };
  }, [needRisk, inputs, level]);

  const change = (next: Inputs, undoable = true) => {
    if (undoable) setHistory((h) => [...h.slice(-49), inputs]);
    setInputs(next);
    saveStoredInputs(next);
  };
  // One slider drag has one editId, so one Undo reverses all of it
  const edit = (next: Inputs, editId: number) => {
    change(next, editId !== lastEdit.current);
    lastEdit.current = editId;
  };
  const undo = () => {
    if (!history.length) return;
    change(history[history.length - 1], false);
    setHistory((h) => h.slice(0, -1));
    lastEdit.current = 0;
  };
  const go = (v: View) => { window.location.hash = v; };
  const updateMetadata = (m: AssumptionsMetadataMap) => { setMetadata(m); saveStoredAssumptionsMetadata(m); };
  const updateActuals = (a: ActualMonthData[]) => { setActuals(a); saveStoredActuals(a); };
  const updateScenarios = (s: SavedScenario[]) => { setScenarios(s); saveStoredScenarios(s); };

  const menu = (item: MenuItem) => {
    if (item === 'excel') exportSimulatorToExcel(inputs, result, metadata, name, risk ?? runRiskSimulation(inputs, level.multiplier, 2000), level.label);
    else if (item === 'pdf') setPdf(true);
    else if (item === 'theme') { saveStoredTheme(dark ? 'light' : 'dark'); setDark(!dark); }
    else go(item);
  };
  const loadScenario = (s: SavedScenario) => {
    const clean = sanitizeInputs(s.inputs);
    if (clean.wasMigrated) setNotice(true);
    change(clean.inputs);
    if (s.metadata) updateMetadata(s.metadata);
    if (s.actuals) updateActuals(s.actuals);
    go('drivers');
  };

  const index = PAGES.findIndex((p) => p.id === view);
  const page = PAGES[index], next = PAGES[index + 1];
  return (
    <div className="ps">
      {notice && <div className="note"><span>{MIGRATION_NOTICE_MESSAGE}</span><button type="button" className="more" onClick={() => setNotice(false)}>Close</button></div>}
      <TopBar page={page?.id ?? null} onPage={go} presetId={presetId} onPreset={(id) => change(PRESET_SCENARIOS.find((p) => p.id === id)!.inputs)}
        onUndo={undo} canUndo={history.length > 0} dark={dark} onMenu={menu} />
      {page ? (
        <div className="ly">
          <VariablePanel page={page.id} title={page.panel} inputs={inputs} onEdit={edit} metadata={metadata} onMetadata={updateMetadata} />
          <main className="mn">
            <page.Page inputs={inputs} base={BASE_RESULT} scenario={result} name={name} risk={risk} baseRisk={baseRisk} uncertaintyId={uncertaintyId} onUncertainty={setUncertaintyId} />
            {next && <button type="button" className="btn" onClick={() => go(next.id)}>Next: {next.tab}</button>}
          </main>
        </div>
      ) : (
        <main className="mn">
          <button type="button" className="more" onClick={() => go('drivers')}>Back to the simulator</button>
          {view === 'saved' && (
            <ScenarioCompare currentInputs={inputs} savedScenarios={scenarios} onLoadScenario={loadScenario}
              onDeleteScenario={(id) => updateScenarios(scenarios.filter((s) => s.id !== id))}
              onSaveScenario={(title) => updateScenarios([{ id: `sc_${Date.now()}`, name: title, timestamp: Date.now(), inputs, metadata, actuals }, ...scenarios])} />
          )}
          {view === 'actuals' && <ActualResultsTracker inputs={inputs} result={result} actuals={actuals} onUpdateActuals={updateActuals} />}
          {view === 'tests' && <EngineTests />}
        </main>
      )}
      {pdf && <DirectorReportModal inputs={inputs} result={result} metadata={metadata} scenarioName={name} riskData={risk} uncertaintyLabel={level.label} onClose={() => setPdf(false)} />}
    </div>
  );
}
````

### `tests/simulator.test.ts`

````ts
import { describe, expect, it } from 'vitest';
import { partnerCommission, partnerPay, peopleWon, simulate, visitEconomics } from '../src/engine.ts';
import { BASE_INPUTS, DEFAULT_ASSUMPTIONS_METADATA, INPUT_CATEGORIES, PRESET_SCENARIOS } from '../src/constants/presets.ts';
import { PAGE_INPUTS } from '../src/constants/pageInputs.ts';
import { compareDrivers, moneyRunsOut } from '../src/utils/driverComparison.ts';
import { at, bookingFeeNeeded, capacity, patientSplit, payouts, total, visitMargin } from '../src/utils/pageFigures.ts';
import { checkViabilityTests } from '../src/utils/viability.ts';
import { calculateNurseCost, checkMonthlyWarnings, createEmptyActualMonth } from '../src/utils/actuals.ts';
import { sanitizeInputs } from '../src/utils/storage.ts';
import { formatRM } from '../src/utils/format.ts';

const B = BASE_INPUTS;
const preset = (id: string) => PRESET_SCENARIOS.find((p) => p.id === id)!.inputs;

describe('Pricing rules', () => {
  it('RM20 booking fee at 50% gives RM10 each, for nurses and doctors', () => {
    const s = { ...B, bookingFee: 20, adminChargePct: 50, doctorChargePct: 50 };
    for (const kind of ['nurse', 'doctor'] as const) {
      const v = visitEconomics(s, kind);
      expect(v.commission).toBe(10);
      expect(v.providerKeeps).toBeCloseTo(v.fee - 10, 6);
    }
  });
  it('the admin charge is never more than the booking fee', () => {
    expect(visitEconomics({ ...B, adminChargePct: 100 }, 'nurse').commission).toBe(50);
    expect(visitEconomics({ ...B, adminChargePct: 500 }, 'nurse').commission).toBe(50);
  });
  it('patients pay only the booking fee online, and the rest directly', () => {
    const v = visitEconomics(B, 'nurse');
    expect(v.booking).toBe(50);
    expect(v.direct).toBeCloseTo(v.fee + B.consumables - 50, 6);
    expect(v.refunds).toBeCloseTo(50 * 0.015, 6);
    expect(v.gateway).toBeCloseTo((50 * 0.015 + 1) / 0.96, 6); // 4% of bookings are cancelled late, and were paid too
  });
  it('the splits add up', () => {
    const add = (o: Record<string, number>) => Object.values(o).reduce((a, x) => a + x, 0);
    for (const p of PRESET_SCENARIOS) for (const more of [{}, { bookingFeeOnTop: true }, { bookingFee: 300 }, { bookingFee: 0 }]) {
      const s = { ...p.inputs, ...more }, r = simulate(s);
      expect(add(patientSplit(r))).toBeCloseTo(r.unit.patientPays, 6);
      expect(add(visitMargin(s, r))).toBeCloseTo(r.keptPerVisit, 6);
    }
  });
});

describe('Recruitment, capacity and subscriptions', () => {
  it('people won is budget divided by cost, rounded up', () => {
    expect(peopleWon(3000, 120)).toBe(25);
    expect(peopleWon(7000, 120)).toBe(59);
    expect(peopleWon(0, 120)).toBe(0);
    const r = simulate(B);
    expect(at(r, 13).paidPatients).toBe(59);
    expect(at(r, 13).patientMarketing).toBe(7000);
    expect(at(r, 12).newNurses - at(r, 12).partnerNurses).toBeCloseTo(1, 6);
  });
  it('capacity is patients a day times days a month', () => {
    expect(capacity(B, simulate(B)).map((c) => c.perDay * c.days)).toEqual([88, 16, 10]);
  });
  it('every active nurse and doctor pays the subscription', () => {
    const m = at(simulate(B), 24);
    expect(m.subscriptions).toBeCloseTo((m.ft + m.pt + m.doctors) * 50, 6);
  });
  it('booking fees collected = payouts + what UNICSMED keeps of them', () => {
    const r = simulate(B), m = at(r, 24), n = r.kinds.nurse, d = r.kinds.doctor, nurses = m.ftVisits + m.ptVisits;
    const kept = nurses * (n.commission + n.forfeitGross) + m.docVisits * (d.commission + d.forfeitGross);
    expect(m.payFt + m.payPt + m.payDoc + kept).toBeCloseTo(m.billings, 6);
    expect(payouts(m).all).toBeCloseTo(m.payFt + m.payPt + m.payDoc + m.affiliate, 6);
  });
});

describe('Partner commission', () => {
  it('pays a fixed amount for each subscriber, by tier', () => {
    expect([4, 5, 20, 21, 50, 51].map((n) => partnerPay(B, n).pay)).toEqual([0, 25, 100, 210, 500, 765]);
  });
  it('or one fixed sum for the tier', () => {
    const s = { ...B, commissionPerSubscriber: false, tier1Pay: 100, tier2Pay: 300, tier3Pay: 500 };
    expect([4, 5, 20, 21, 50, 51].map((n) => partnerPay(s, n).pay)).toEqual([0, 100, 100, 300, 300, 500]);
  });
  it('each tier can be changed on its own, and never passes the subscriptions', () => {
    expect(partnerPay({ ...B, tier2Pay: 12 }, 30).pay).toBe(360);
    expect(partnerPay({ ...B, tier3Pay: 400 }, 60).pay).toBe(3000);
  });
  it('adds up across partners: 10 partners with 100 subscribers', () => {
    // 2 partners have 30 each at RM10, 3 have 10 each at RM5, 5 have 2 each at nothing
    expect(partnerCommission(B, 10, 100)).toBeCloseTo(600 + 150, 6);
  });
});

describe('Scenarios', () => {
  it.each([['cautious', -2089173, 2089173, null, null], ['base', -1110254, 1110254, null, null], ['ambitious', 2691616, 290713, 1, 18]] as const)(
    '%s gives the expected result', (id, cash, funding, lasting, payback) => {
      const r = simulate(preset(id));
      expect(Math.round(r.fiveYearCash)).toBe(cash);
      expect(Math.round(r.fundingNeeded)).toBe(funding);
      expect(r.breakEvenMonth).toBe(lasting);
      expect(r.paybackMonth).toBe(payback);
      expect(total(r, 'net', -99)).toBeCloseTo(r.fiveYearCash, 4);
    });
  it('money runs out in month 47 in the base case', () => {
    expect(moneyRunsOut(simulate(B), B.funding)).toBe(47);
    expect(checkViabilityTests(B, simulate(B)).verdict).toBe('Not viable as set');
  });
  it('the booking fee needed is the lowest that gives the money back', () => {
    expect(bookingFeeNeeded(B)).toBe(80);
    expect(simulate({ ...B, bookingFee: 80 }).fiveYearCash).toBeGreaterThanOrEqual(0);
    expect(simulate({ ...B, bookingFee: 79 }).fiveYearCash).toBeLessThan(0);
    expect(bookingFeeNeeded(preset('ambitious'))).toBe(30);
  });
  it('ranks the drivers', () => {
    const { rows } = compareDrivers(B, preset('ambitious'));
    expect(rows[0].id).toBe('charge');
    expect(Math.round(rows[0].effect)).toBe(973225);
  });
});

describe('Inputs and saved work', () => {
  it('every input has a definition, a note and one page', () => {
    const expected = Object.keys(B).filter((k) => k !== 'feeScale').sort();
    const defined = INPUT_CATEGORIES.flatMap((c) => [...c.fields, ...(c.choices ?? [])]);
    expect(defined.map((f) => f.key as string).sort()).toEqual(expected);
    for (const f of defined) expect(f.base).toBe(B[f.key]);
    expect(Object.keys(DEFAULT_ASSUMPTIONS_METADATA).sort()).toEqual(expected);
    const { drivers, payouts: shortcuts, ...rest } = PAGE_INPUTS;
    expect(Object.values(rest).flatMap((p) => [...p.visible, ...p.more] as string[]).sort()).toEqual(expected);
    expect([...drivers.visible, ...shortcuts.visible].every((k) => expected.includes(k))).toBe(true);
  });
  it('work saved under the old rules does not carry the old admin charge over', () => {
    const { inputs, wasMigrated } = sanitizeInputs({ basicFee: 170, adminChargePct: 25, tier1Pct: 10, tier2From: 50, freePatients: 5 });
    expect(wasMigrated).toBe(true);
    expect(inputs).toMatchObject({ basicFee: 170, adminChargePct: 50, tier2From: 21, freePatients: 0, feeScale: 1 });
  });
  it('keeps inputs saved under the new rules, within limits', () => {
    expect(sanitizeInputs({ ...B, adminChargePct: 75 })).toEqual({ inputs: { ...B, adminChargePct: 75 }, wasMigrated: false });
    expect(sanitizeInputs({ ...B, adminChargePct: 300 }).inputs.adminChargePct).toBe(100);
  });
});

describe('Actual results', () => {
  it('an empty month gives no warning, and a month on plan gives none either', () => {
    const plan = at(simulate(B), 12);
    expect(checkMonthlyWarnings(createEmptyActualMonth(12), plan, B)).toEqual([]);
    const actual = { ...createEmptyActualMonth(12), paidPatients: 25, marketingSpend: 3000, directNurses: 1, nurseAdSpend: 200, partnerNurses: 1, net: plan.net };
    expect(checkMonthlyWarnings(actual, plan, B)).toEqual([]);
    expect(calculateNurseCost(200, 1)).toBe(200);
  });
  it('warns when the month is much worse than plan', () => {
    const plan = at(simulate(B), 12);
    const keys = checkMonthlyWarnings({ ...createEmptyActualMonth(12), paidPatients: 15, net: plan.net - 5000 - Math.abs(plan.net) }, plan, B).map((w) => w.metricKey);
    expect(keys).toEqual(['paidPatients', 'net']);
  });
  it('shows losses with a minus sign and never shows a wrong number as RM0', () => {
    expect(formatRM(-5000)).toBe('\u2212RM5,000');
    expect(formatRM(NaN)).toBe('n/a');
  });
});
````

### `README.md`

````markdown
# UNICSMED profit simulator

Shows the directors of UNICSMED which revenue and cost drivers decide whether the home wound care platform makes a lasting profit before its money runs out. All money is in Malaysian ringgit, at today's prices, before company tax.

## How UNICSMED earns

- **Admin charge:** a share of the booking fee on every visit, for nurses and doctors. It can never be more than the booking fee. On a RM20 booking fee, 50% means RM10 for UNICSMED and RM10 for the nurse, who also keeps the rest of the visit fee.
- **Subscription:** a fixed amount a month from every active nurse and doctor. All of them are freelance; UNICSMED employs none.
- Patients pay only the booking fee online. They pay the rest directly to the nurse or doctor, so card fees and refunds apply only to the booking fee.
- **Dressings:** a margin on dressings bought through UNICSMED.
- **Late cancellations:** half of each forfeited booking fee.

## How growth works

- New patients a month = marketing budget divided by cost per new patient, rounded up, to a ceiling.
- New nurses a month = recruitment budget divided by cost per new nurse, rounded up, plus those brought by partners.
- Each provider's capacity = patients a day x days worked a month.
- Partners earn a fixed amount a month from the subscriptions of the people they referred: for each active subscriber, or one sum for the tier. The amount depends on how many they have: Tier 1 from 5, Tier 2 from 21, Tier 3 from 51. Below 5 they earn nothing. It can never be more than the subscription.

## Files

- `src/engine.ts`: the whole calculation
- `src/constants/presets.ts`: the inputs, their limits and the three scenarios
- `src/pages`: the nine pages
- `tests`: run with `npm test`
````

## Step 3. Make these edits

In each file, find the first text and replace it with the second, or delete it where it says so. Each one appears exactly once.

### `src/utils/storage.ts`

**Edit 1.** Find:

````ts
const STORAGE_KEY_ACTUALS =
````

Replace with:

````ts
const STORAGE_KEY_METADATA_CLEANED = 'unicsmed_sim_metadata_cleaned';
const STORAGE_KEY_ACTUALS =
````

**Edit 2.** Find:

````ts
export function loadStoredInputs()
````

Replace with:

````ts
// True when this browser has inputs from an earlier visit
export function hasStoredInputs(): boolean {
  const storage = getStorage();
  return !!storage && [STORAGE_KEY_INPUTS, STORAGE_KEY_OLD_INPUTS_V2, STORAGE_KEY_OLD_INPUTS_V1].some((k) => storage.getItem(k) !== null);
}

export function loadStoredInputs()
````

**Edit 3.** Find:

````ts
    const raw = storage.getItem(STORAGE_KEY_METADATA);
    if (!raw)
````

Replace with:

````ts
    // Older versions marked some sources as quotes by mistake. Correct them once, never again, so a real quote is kept
    const alreadyCleaned = storage.getItem(STORAGE_KEY_METADATA_CLEANED) !== null;
    storage.setItem(STORAGE_KEY_METADATA_CLEANED, '1');

    const raw = storage.getItem(STORAGE_KEY_METADATA);
    if (!raw)
````

**Edit 4.** Find:

````ts
    for (const key of RESETTABLE_METADATA_KEYS) {
      if (parsed[key]) {
````

Replace with:

````ts
    for (const key of RESETTABLE_METADATA_KEYS) {
      if (!alreadyCleaned && parsed[key]) {
````

**Edit 5.** Find:

````ts
  'ptJoining',
];
````

Replace with:

````ts
  'ptJoining',
  ...['chargeOnConsumables', 'commissionBase', 'tier1Pct', 'tier2Pct', 'tier3Pct', 'ftVisits', 'ptVisits', 'docVisits', 'ftSalaried', 'travelPay'],
];

// These names stay, but their meaning changed when the admin charge became a share of the booking fee
const CHANGED_KEYS = ['adminChargePct', 'doctorChargePct', 'tier2From', 'tier3From', 'freePatients', 'freeGrowthPct'];
````

**Edit 6.** Find:

````ts
'Updated to the new model. Please check the marketing, recruitment, team and office figures.'
````

Replace with:

````ts
'Updated to the new pricing rules. Please check the booking fee, admin charge, partner and provider figures.'
````

**Edit 7.** Find:

````ts
  const clean: any = { ...BASE_INPUTS };
````

Replace with:

````ts
  // Inputs saved under the old rules: start the changed ones from base
  if (!('subscription' in raw)) {
    raw = { ...raw };
    for (const key of CHANGED_KEYS) delete raw[key];
  }

  const clean: any = { ...BASE_INPUTS };
````

### `src/utils/risk.ts`

**Edit 8.** Find:

````ts
ptVisits: Math.max(1, base.ptVisits * ptVisitsFactor)
````

Replace with:

````ts
ptPerDay: Math.max(0.1, base.ptPerDay * ptVisitsFactor)
````

**Edit 9.** Find:

````ts
ftVisits: Math.max(1, base.ftVisits * ftVisitsFactor)
````

Replace with:

````ts
ftPerDay: Math.max(0.1, base.ftPerDay * ftVisitsFactor)
````

### `src/utils/excelExport.ts`

**Edit 10.** Find:

````ts
    'Partner Visits',
````

Replace with:

````ts
    'Paying Subscribers',
````

**Edit 11.** Find:

````ts
Math.round(m.partnerVisits)
````

Replace with:

````ts
Math.round(m.subscribers)
````

**Edit 12.** Find:

````ts
    'UNICSMED Income',
````

Replace with:

````ts
    'UNICSMED Income incl. Subscriptions',
````

**Edit 13.** Find:

````ts
    { label: 'UNICSMED income', key: 'income' as const },
````

Replace with:

````ts
    { label: 'UNICSMED income', key: 'income' as const },
    { label: 'Of which subscriptions', key: 'subscriptions' as const },
````

**Edit 14.** Find:

````ts
inputs.ftSalaried ? 'Salaried' : `RM${Math.round(m12Earnings)}/mo vs RM${inputs.ftIncome}`, 'M12 earnings ≥ target or salaried'
````

Replace with:

````ts
`RM${Math.round(m12Earnings)}/mo vs RM${inputs.ftIncome}`, 'M12 earnings ≥ target'
````

**Edit 15.** Find:

````ts
    'Patient Billings',
````

Replace with:

````ts
    'Booking Fees Paid Online',
````

**Edit 16.** Find:

````ts
    'FT Salaries',
````

Replace with:

````ts
    'Paid Out to Nurses & Doctors',
````

**Edit 17.** Find:

````ts
      Math.round(m.ftPayroll),
````

Replace with:

````ts
      Math.round(m.payFt + m.payPt + m.payDoc),
````

**Edit 18.** Find:

````ts
    { label: 'Paid by patients', key: 'billings' as const },
````

Replace with:

````ts
    { label: 'Booking fees paid online', key: 'billings' as const },
    { label: 'Paid directly to nurses and doctors', key: 'direct' as const },
````

**Edit 19.** Delete this:

````ts
    ...(inputs.ftSalaried ? [{ label: 'Full-time provider salaries', key: 'ftPayroll' as const }] : []),
````

**Edit 20.** Find:

````ts
  // Browser download trigger
````

Replace with:

````ts
  // -------------------------------------------------------------
  // Sheet 6: Monthly payouts
  // -------------------------------------------------------------
  const wsPayouts = wb.addWorksheet('Monthly payouts');
  wsPayouts.columns = [10, 18, 18, 14, 14, 16, 26, 26, 22].map((width) => ({ width }));
  wsPayouts.addRow(['Month', 'Full-time nurses', 'Part-time nurses', 'Doctors', 'Partners', 'Total paid out', 'Each full-time nurse earns', 'Each part-time nurse earns', 'Each doctor earns']);
  result.months.filter((m) => m.m >= 1).forEach((m) => {
    const row = wsPayouts.addRow([m.m, m.payFt, m.payPt, m.payDoc, m.affiliate, m.payFt + m.payPt + m.payDoc + m.affiliate, m.ftEarnings, m.ptEarnings, m.docEarnings]);
    for (let c = 2; c <= 9; c++) row.getCell(c).numFmt = RM_FMT;
  });

  // Browser download trigger
````

### `src/components/DirectorReportModal.tsx`

**Edit 21.** Find:

````ts
name: 'UNICSMED admin charge', val: `${inputs.adminChargePct}%`
````

Replace with:

````ts
name: 'Admin charge, share of booking fee', val: `${inputs.adminChargePct}%`
````

**Edit 22.** Find:

````ts
      key: 'tier1Pct' as keyof Inputs,
      name: 'Partner commission tiers (1 to 3)',
      val: `Tier 1: ${inputs.tier1Pct}% · Tier 2: ${inputs.tier2Pct}% (from ${inputs.tier2From} visits) · Tier 3: ${inputs.tier3Pct}% (from ${inputs.tier3From} visits)`,
````

Replace with:

````ts
      key: 'tier1Pay' as keyof Inputs,
      name: `Partner commission a month, ${inputs.commissionPerSubscriber ? 'per subscriber' : 'per tier'}`,
      val: `From ${inputs.tier1From}: RM${inputs.tier1Pay} · from ${inputs.tier2From}: RM${inputs.tier2Pay} · from ${inputs.tier3From}: RM${inputs.tier3Pay}`,
````

**Edit 23.** Find:

````ts
    { key: 'visitsPerPatient' as keyof Inputs, name: 'Average visits per patient'
````

Replace with:

````ts
    { key: 'subscription' as keyof Inputs, name: 'Monthly subscription per provider', val: formatRM(inputs.subscription) },
    { key: 'visitsPerPatient' as keyof Inputs, name: 'Average visits per patient'
````

**Edit 24.** Find:

````ts
{inputs.ftSalaried ? 'Salaried' : `${formatRM(m12Earnings)}/mo in M12`}
````

Replace with:

````ts
{`${formatRM(m12Earnings)}/mo in M12`}
````

**Edit 25.** Find:

````ts
≥ {formatRM(inputs.ftIncome)} or salaried
````

Replace with:

````ts
≥ {formatRM(inputs.ftIncome)}
````

**Edit 26.** Find:

````ts
{ label: 'Paid by patients', key: 'billings' as const },
````

Replace with:

````ts
{ label: 'Booking fees paid online', key: 'billings' as const },
                      { label: 'Paid directly to providers', key: 'direct' as const },
````

**Edit 27.** Delete this:

````ts
                      ...(inputs.ftSalaried ? [{ label: 'FT provider salaries', key: 'ftPayroll' as const }] : []),
````

### `src/components/FiveYearTable.tsx`

**Edit 28.** Find:

````ts
Platform commissions, dressing product margins & forfeited booking fee share
````

Replace with:

````ts
Admin charges, subscriptions, dressing margins and forfeited booking fees
````

**Edit 29.** Find:

````ts
Performance tiered commissions paid to recruitment affiliate partners
````

Replace with:

````ts
Fixed monthly amounts out of the subscriptions of the people partners referred
````

**Edit 30.** Find:

````ts
  billings: number;
````

Replace with:

````ts
  billings: number;
  direct: number;
````

**Edit 31.** Delete this:

````ts
  ftPayroll: number;
````

**Edit 32.** Find:

````ts
      billings: list.reduce((acc, m) => acc + m.billings, 0),
````

Replace with:

````ts
      billings: list.reduce((acc, m) => acc + m.billings, 0),
      direct: list.reduce((acc, m) => acc + m.direct, 0),
````

**Edit 33.** Delete this:

````ts
      ftPayroll: list.reduce((acc, m) => acc + m.ftPayroll, 0),
````

**Edit 34.** Find:

````ts
    billings: periods.reduce((acc, p) => acc + p.billings, 0),
````

Replace with:

````ts
    billings: periods.reduce((acc, p) => acc + p.billings, 0),
    direct: periods.reduce((acc, p) => acc + p.direct, 0),
````

**Edit 35.** Delete this:

````ts
    ftPayroll: periods.reduce((acc, p) => acc + p.ftPayroll, 0),
````

**Edit 36.** Find:

````ts
      label: 'Paid by patients',
      desc: 'Gross billings collected from patients across all visit tiers',
      getValue: (p: PeriodSummary) => p.billings,
      isTotal: false,
    },
````

Replace with:

````ts
      label: 'Booking fees paid online',
      desc: 'The only money patients pay through UNICSMED',
      getValue: (p: PeriodSummary) => p.billings,
      isTotal: false,
    },
    {
      label: 'Paid directly to nurses and doctors',
      desc: 'The rest of each bill, which never passes through UNICSMED',
      getValue: (p: PeriodSummary) => p.direct,
      isTotal: false,
    },
````

**Edit 37.** Delete this:

````ts
  if (inputs.ftSalaried) {
    rows.push({
      label: 'Full-time provider salaries',
      desc: 'Fixed salaries and employer on-costs (EPF, SOCSO, EIS) for full-time employed providers',
      getValue: (p: PeriodSummary) => p.ftPayroll,
      isTotal: false,
    });
  }
````

**Edit 38.** Find:

````ts
Gateway transaction charges, customer care, messages & insurance reserves
````

Replace with:

````ts
Card fees and refunds on booking fees, messages and insurance
````

### `src/components/ActualResultsTracker.tsx`

**Edit 39.** Find:

````ts
      activePartnerNurses: 0,
      partnerVisits: 0,
````

Replace with:

````ts
      partnerSubscribers: 0,
      subscribers: 0,
      subscriptions: 0,
      direct: 0,
      payFt: 0,
      payPt: 0,
      payDoc: 0,
      ptEarnings: 0,
      docEarnings: 0,
````

**Edit 40.** Find:

````ts
actual.month <= 12 ? inputs.nurseBudgetEarly
````

Replace with:

````ts
actual.month <= 24 ? inputs.nurseBudgetEarly
````

**Edit 41.** Delete this:

````ts
      ftPayroll: 0,
````

### `src/components/ProviderWorkTable.tsx`

**Edit 42.** Delete this:

````ts
                        {inputs.ftSalaried && (
                          <span className="text-[13px] text-slate-400 font-sans ml-1">(salary)</span>
                        )}
````

**Edit 43.** Find:

````ts
>Full-time Staff<
````

Replace with:

````ts
>Full-time Nurses<
````

**Edit 44.** Find:

````ts
= ({ inputs, result }) =>
````

Replace with:

````ts
= ({ result }) =>
````

### `src/utils/viability.ts`

**Edit 45.** Find:

````ts
inputs.ftSalaried || m12Earnings
````

Replace with:

````ts
m12Earnings
````

## Step 4. Check before you say it is finished

Run the type check, all tests (24 must pass) and the production build. Then open the app and confirm each of these on screen:

| Select | Page | Must show |
|---|---|---|
| Same as base | Profit drivers | "Base case: the money runs out in month 47, with no lasting profit" |
| Ambitious | Profit drivers | "Ambitious case: lasting profit from month 1, within the money available" |
| Ambitious | Price | Kept after visit costs RM36.23, base RM23.73. Booking fee needed RM30, base RM80 |
| Ambitious | Nurses | Full-time nurse 88 a month, part-time nurse 16, doctor 10 |
| Ambitious | Partners | One partner earns RM25 with 5 subscribers, RM210 with 21 and RM765 with 51 |
| Ambitious | Payouts | "In month 12, UNICSMED pays out RM9,564 to nurses, doctors and partners", and a table of 12 months |
| Ambitious | Cash | A line chart, and "RM800k covers the plan, with RM509k to spare" |
| Ambitious | Verdict | Viable: 8 of 8 tests pass, base 3 of 8 |

On the Price page, set the booking fee to RM20 and the admin charge to 50%. "Admin charge per nurse visit" must show RM10. Then list anything you did not copy exactly.
