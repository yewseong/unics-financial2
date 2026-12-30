# UNICSMED viability simulator: two provider types, bootstrap cost plan and hosting

This continues the UNICSMED viability simulator already built in this project. It changes the business model, so the calculation engine is replaced this time. Keep the design, sign-in, exports, saved scenarios and everything else not mentioned here.

## What changes

1. **Two types of service provider.** (a) Full-time providers, who are not doctors, can take visits at any time. (b) Part-time providers, nurses and doctors, work only after their normal work hours. Some visits need a doctor.
2. **Bootstrap for the first two years.** Core team pay is low in years 1 and 2 and rises each year. No extra staff are hired before year 3 (month 25), then one more person for every set number of monthly visits. There is no office until year 3.
3. **Hosting on Render or Cloudflare**, using their published prices, in place of a fixed cloud cost.

## 1. Replace `src/engine.ts` with exactly this code

Do not rewrite, simplify or "improve" it, and do not calculate results anywhere else.

```ts
export type Inputs = {
  // Prices
  basicFee: number; advancedFee: number; specialistFee: number; assessmentFee: number;
  basicSharePct: number; advancedSharePct: number; adminChargePct: number; minNursePay: number;
  bookingFeeOnTop: boolean; chargeOnConsumables: boolean;
  // Doctor visits
  doctorSharePct: number; doctorFee: number; doctorChargePct: number; minDoctorPay: number;
  // Demand
  startPatients: number; growthPct: number; maxPatients: number; visitsPerPatient: number; visitsPerMonth: number;
  officeHoursPct: number; marketingPerPatient: number; lateCancelPct: number;
  // Full-time providers (not doctors)
  ftStart: number; ftJoining: number; ftLeavingPct: number; ftVisits: number; ftIncome: number; ftSalaried: boolean; travelPay: number;
  // Part-time providers, after work hours
  ptStart: number; ptJoining: number; ptLeavingPct: number; ptVisits: number;
  docStart: number; docJoining: number; docLeavingPct: number; docVisits: number;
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
  m: number; newPatients: number; demand: number; visits: number;
  ftVisits: number; ptVisits: number; docVisits: number; lostOfficeHours: number; lostAfterHours: number; lostDoctor: number;
  ft: number; pt: number; doctors: number; ftBooked: number; ptBooked: number; docBooked: number; ftEarnings: number;
  hires: number; team: number; office: number; hosting: number; other: number; ftPayroll: number; oneOff: number;
  billings: number; income: number; visitCosts: number; marketing: number; net: number; cumulative: number;
};

const BOOKING_FEE = 50;
const FORFEIT_SHARE = 0.5; // UNICSMED's half of a forfeited booking fee

// One visit. 'nurse' = paid per visit, 'doctor' = part-time doctor, 'salaried' = employed full-time provider
export function visitEconomics(s: Inputs, kind: 'nurse' | 'doctor' | 'salaried') {
  const basic = Math.min(100, s.basicSharePct) / 100;
  const advanced = Math.min(1 - basic, s.advancedSharePct / 100);
  const followUp = basic * s.basicFee + advanced * s.advancedFee + (1 - basic - advanced) * s.specialistFee;
  const v = Math.max(1, s.visitsPerPatient);
  const fee = (kind === 'doctor' ? s.doctorFee : (s.assessmentFee + followUp * (v - 1)) / v) * s.feeScale;
  const charge = kind === 'salaried' ? 1 : (kind === 'doctor' ? s.doctorChargePct : s.adminChargePct) / 100;
  const onTop = s.bookingFeeOnTop ? BOOKING_FEE : 0;
  const patientPays = fee + s.consumables + onTop;
  const commission = fee * charge + (s.chargeOnConsumables && kind !== 'salaried' ? s.consumables * charge : 0);
  const bought = kind === 'salaried' ? 1 : s.boughtViaUnicsmedPct / 100;
  const productMargin = s.consumables * bought * (s.productMarginPct - s.shippingPct) / 100;
  const late = Math.min(0.95, s.lateCancelPct / 100);
  const latePerVisit = late / (1 - late); // late cancellations per completed visit
  const forfeitGross = latePerVisit * BOOKING_FEE * FORFEIT_SHARE;
  const forfeitNet = forfeitGross - latePerVisit * (BOOKING_FEE * s.gatewayPct / 100 + s.gatewayFlat);
  const gateway = patientPays * s.gatewayPct / 100 + 2 * s.gatewayFlat; // booking fee, then balance
  const refunds = patientPays * s.refundPct / 100;
  const travel = kind === 'salaried' ? s.travelPay : 0; // self-employed providers pay their own travel
  const contribution = commission + productMargin + onTop + forfeitNet - gateway - refunds - s.messaging - s.insurance - travel;
  const income = commission + productMargin + onTop + forfeitGross;
  return { fee, patientPays, commission, productMargin, forfeitNet, gateway, refunds, travel, contribution, income, providerKeeps: fee - commission };
}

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
  const kinds = { nurse: visitEconomics(s, 'nurse'), doctor: visitEconomics(s, 'doctor'), salaried: visitEconomics(s, 'salaried') };
  const ftUnit = s.ftSalaried ? kinds.salaried : kinds.nurse;
  const v = Math.max(1, s.visitsPerPatient);
  const perMonth = Math.max(1, s.visitsPerMonth);
  const cohortMonths = Math.ceil(v / perMonth);
  const onCost = 1 + s.employerPct / 100; // EPF, SOCSO and EIS paid by the employer
  const teamPay = [s.teamY1, s.teamY2, s.teamY3, s.teamY4, s.teamY5].map(x => x * onCost);
  const steady = s.otherRunning + s.penTest / 12;
  const discount = Math.pow(1 + s.requiredReturnPct / 100, 1 / 12);
  const oneOff = s.build + s.legal + s.penTest + (s.ftStart + s.ptStart + s.docStart) * s.onboardingCost;
  const joinCost = (s.ftJoining + s.ptJoining + s.docJoining) * s.onboardingCost;
  const months: Month[] = [];
  const arrivals: number[] = [];
  let cumulative = 0, npv = 0, lowest = 0, lowestMonth = 0, k = 0;
  let breakEvenMonth: number | null = null, paybackMonth: number | null = null, firstProfitMonth: number | null = null;

  const record = (row: Omit<Month, 'cumulative' | 'net'>) => {
    const net = row.income - row.visitCosts - row.marketing - row.team - row.office - row.hosting - row.other - row.ftPayroll - row.oneOff;
    cumulative += net;
    npv += net / Math.pow(discount, k++);
    if (cumulative < lowest) { lowest = cumulative; lowestMonth = row.m; }
    months.push({ ...row, net, cumulative });
    return net;
  };

  const none = { newPatients: 0, demand: 0, visits: 0, ftVisits: 0, ptVisits: 0, docVisits: 0, lostOfficeHours: 0, lostAfterHours: 0,
    lostDoctor: 0, ft: 0, pt: 0, doctors: 0, ftBooked: 0, ptBooked: 0, docBooked: 0, ftEarnings: 0, hires: 0, office: 0, ftPayroll: 0,
    billings: 0, income: 0, visitCosts: 0, marketing: 0 };
  const pre = Math.max(0, Math.round(s.preLaunchMonths));
  // With no months before launch, the one-off costs are recorded as month 0
  if (pre < 1) record({ ...none, m: 0, team: 0, hosting: 0, other: 0, oneOff });
  for (let i = 0; i < pre; i++) { // half of year 1 running costs before launch
    record({ ...none, m: i - pre + 1, team: teamPay[0] / 2, hosting: hostingUsd(s, 0, 0) * s.usdRate, other: steady / 2, oneOff: i === 0 ? oneOff : 0 });
  }

  let ft = s.ftStart, pt = s.ptStart, doctors = s.docStart, totalVisits = 0, ftTotal = 0, docTotal = 0, payrollTotal = 0;
  for (let m = 1; m <= 60; m++) {
    const newPatients = Math.min(s.maxPatients, s.startPatients * Math.pow(1 + s.growthPct / 100, m - 1));
    arrivals.push(newPatients);
    let demand = 0;
    for (let j = 0; j < cohortMonths && j < m; j++) demand += arrivals[m - 1 - j] * Math.min(perMonth, v - j * perMonth);
    if (m > 1) {
      ft = ft * (1 - s.ftLeavingPct / 100) + s.ftJoining;
      pt = pt * (1 - s.ptLeavingPct / 100) + s.ptJoining;
      doctors = doctors * (1 - s.docLeavingPct / 100) + s.docJoining;
    }
    // Doctors work after hours only, and only doctors can do doctor visits
    const wantDoctor = demand * s.doctorSharePct / 100, docCap = doctors * s.docVisits;
    const docVisits = Math.min(wantDoctor, docCap);
    // Office-hours visits need a full-timer. After hours, part-timers go first and full-timers fill gaps;
    // if full-timers are on salary, their spare time is already paid for, so it is used first
    const wantNurse = demand - wantDoctor, wantOffice = wantNurse * s.officeHoursPct / 100, wantAfter = wantNurse - wantOffice;
    const ftCap = ft * s.ftVisits, ptCap = pt * s.ptVisits;
    const office = Math.min(wantOffice, ftCap);
    const spare = ftCap - office;
    const ptVisits = s.ftSalaried ? Math.min(Math.max(0, wantAfter - spare), ptCap) : Math.min(wantAfter, ptCap);
    const ftAfter = Math.min(wantAfter - ptVisits, spare);
    const ftVisits = office + ftAfter;
    const visits = ftVisits + ptVisits + docVisits;
    totalVisits += visits; ftTotal += ftVisits; docTotal += docVisits;

    const sum = (key: 'patientPays' | 'income' | 'contribution') => ftVisits * ftUnit[key] + ptVisits * kinds.nurse[key] + docVisits * kinds.doctor[key];
    const income = sum('income');
    const year = Math.ceil(m / 12);
    const hires = m >= s.firstHireMonth ? Math.floor(visits / Math.max(1, s.visitsPerHire)) : 0;
    const ftPayroll = s.ftSalaried ? ft * s.ftIncome * onCost : 0;
    payrollTotal += ftPayroll;
    const net = record({
      m, newPatients, demand, visits, ftVisits, ptVisits, docVisits,
      lostOfficeHours: wantOffice - office, lostAfterHours: wantAfter - ftAfter - ptVisits, lostDoctor: wantDoctor - docVisits,
      ft, pt, doctors, ftBooked: ftVisits / (ftCap || 1), ptBooked: ptVisits / (ptCap || 1), docBooked: docVisits / (docCap || 1),
      ftEarnings: s.ftSalaried ? s.ftIncome : (ft > 0 ? ftVisits * kinds.nurse.providerKeeps / ft : 0),
      hires, team: teamPay[year - 1] + hires * s.hirePay * onCost,
      office: m >= s.officeStartMonth ? s.officeRent : 0,
      hosting: hostingUsd(s, visits, totalVisits) * s.usdRate, other: steady, ftPayroll,
      oneOff: m === s.officeStartMonth ? s.officeSetup : 0,
      billings: sum('patientPays'), income, visitCosts: income - sum('contribution'),
      marketing: newPatients * s.marketingPerPatient + (m > 1 ? joinCost : 0),
    });
    if (net >= 0) { firstProfitMonth ??= m; breakEvenMonth ??= m; } else breakEvenMonth = null; // must hold to month 60
    if (cumulative >= 0) { paybackMonth ??= m; } else paybackMonth = null;
  }

  // Average visit over five years, weighted by who did the visits
  const t = totalVisits || 1, wDoc = totalVisits ? docTotal / t : 0, wSal = s.ftSalaried ? ftTotal / t : 0, wNurse = 1 - wDoc - wSal;
  const unit = Object.fromEntries((Object.keys(kinds.nurse) as (keyof typeof kinds.nurse)[])
    .map(key => [key, kinds.nurse[key] * wNurse + kinds.doctor[key] * wDoc + kinds.salaried[key] * wSal])) as typeof kinds.nurse;
  const payrollPerVisit = payrollTotal / t;
  const afterPay = unit.contribution - payrollPerVisit;

  // Visits a month needed to cover each year's costs
  const breakEvenVisits = [1, 2, 3, 4, 5].map(y => {
    const rows = months.filter(r => r.m > 12 * (y - 1) && r.m <= 12 * y);
    const fixed = rows.reduce((a, r) => a + r.team - r.hires * s.hirePay * onCost + r.office + r.hosting + r.other, 0) / 12 + joinCost;
    const hirePerVisit = 12 * y > s.firstHireMonth ? s.hirePay * onCost / Math.max(1, s.visitsPerHire) : 0;
    const left = afterPay - hirePerVisit - s.marketingPerPatient / v;
    return left > 0 ? fixed / left : null;
  });
  return {
    kinds, unit, payrollPerVisit, months, oneOff, npv, breakEvenMonth, firstProfitMonth, paybackMonth, lowestMonth, breakEvenVisits,
    fundingNeeded: -lowest, fiveYearCash: cumulative, patientValue: afterPay * v,
  };
}
```

## 2. Replace the inputs

Replace `defaultInputs` and `inputMetadata` with these, in these groups and order. There are 70 user inputs, plus `feeScale`, which is always 1 and never shown or counted. Show the group title with every input, because labels such as "At launch" repeat.

**Prices and admin charge**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| basicFee | Basic Dressing fee | RM | 160 | 60 | 400 | 5 | Market check: from RM150 to RM160 |
| advancedFee | Advanced Wound Care fee | RM | 220 | 80 | 500 | 5 | Assumed; spec leaves it to be set |
| specialistFee | Specialist (NPWT) fee | RM | 320 | 100 | 800 | 10 | Assumed; confirm with clinical lead |
| assessmentFee | First Assessment fee | RM | 200 | 0 | 500 | 5 | Assumed; required for every new patient |
| basicSharePct | Follow-ups at Basic tier | % | 50 | 0 | 100 | 1 | - |
| advancedSharePct | Follow-ups at Advanced tier | % | 40 | 0 | 100 | 1 | The rest are Specialist |
| adminChargePct | Admin charge on visit fees | % | 25 | 5 | 60 | 1 | Open question in the spec |
| minNursePay | Lowest pay per visit nurses accept | RM | 110 | 40 | 300 | 5 | Assumed; ask 10 providers before launch |

**Patient demand**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| startPatients | New patients in month 1 | number | 15 | 1 | 200 | 1 | Assumed; the pilot will show this |
| growthPct | Monthly growth in new patients | % | 8 | 0 | 30 | 0.5 | Assumed |
| maxPatients | Most new patients per month | number | 200 | 10 | 1500 | 10 | Your ceiling for the launch area |
| visitsPerPatient | Visits per patient | number | 12 | 1 | 60 | 1 | Assumed; includes the First Assessment |
| visitsPerMonth | Visits per patient per month | number | 10 | 1 | 30 | 1 | Spec: a dressing change every 2 to 3 days |
| officeHoursPct | Visits wanted in office hours | % | 60 | 0 | 100 | 5 | Assumed; only full-timers can take these |
| marketingPerPatient | Marketing cost per new patient | RM | 120 | 0 | 1000 | 10 | Assumed; clinic referrals lower it |
| lateCancelPct | Late cancellations and no-shows | % | 4 | 0 | 30 | 1 | RM50 booking fee is forfeited |

**Full-time providers, not doctors**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| ftStart | At launch | number | 4 | 0 | 200 | 1 | Assumed |
| ftJoining | Joining per month | number | 1 | 0 | 50 | 0.5 | Assumed |
| ftLeavingPct | Leaving per month | % | 3 | 0 | 20 | 0.5 | Assumed |
| ftVisits | Visits each can do per month | number | 80 | 5 | 150 | 1 | Assumed; about 4 per working day |
| ftIncome | Monthly income each needs, or salary | RM | 4000 | 1700 | 12000 | 100 | Assumed; before EPF |
| travelPay | Travel paid per visit, if on salary | RM | 20 | 0 | 100 | 5 | Self-employed providers pay their own |

**Part-time nurses, after work hours**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| ptStart | At launch | number | 10 | 0 | 200 | 1 | Assumed |
| ptJoining | Joining per month | number | 2 | 0 | 50 | 0.5 | Assumed |
| ptLeavingPct | Leaving per month | % | 3 | 0 | 20 | 0.5 | Assumed |
| ptVisits | Visits each can do per month | number | 16 | 1 | 60 | 1 | Assumed; about 4 per week |

**Part-time doctors, after work hours**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| docStart | At launch | number | 2 | 0 | 100 | 1 | Assumed |
| docJoining | Joining per month | number | 0.5 | 0 | 20 | 0.5 | 0.5 means one every two months |
| docLeavingPct | Leaving per month | % | 3 | 0 | 20 | 0.5 | Assumed |
| docVisits | Visits each can do per month | number | 10 | 1 | 60 | 1 | Assumed |
| doctorSharePct | Visits that need a doctor | % | 5 | 0 | 50 | 1 | Assumed; confirm with clinical lead |
| doctorFee | Doctor visit fee | RM | 400 | 100 | 1200 | 10 | Market check: RM150 to RM450 plus a house call fee |
| doctorChargePct | Admin charge on doctor fees | % | 20 | 5 | 60 | 1 | Assumed |
| minDoctorPay | Lowest pay per visit doctors accept | RM | 250 | 50 | 800 | 10 | Assumed |
| onboardingCost | Cost to onboard any provider | RM | 150 | 0 | 1000 | 10 | Selfie and ID check, review time |

**Core team pay per month**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| teamY1 | Year 1 | RM | 5000 | 0 | 150000 | 500 | Bootstrap; total for everyone, before EPF |
| teamY2 | Year 2 | RM | 8000 | 0 | 150000 | 500 | Bootstrap |
| teamY3 | Year 3 | RM | 15000 | 0 | 150000 | 500 | Assumed |
| teamY4 | Year 4 | RM | 20000 | 0 | 150000 | 500 | Assumed |
| teamY5 | Year 5 | RM | 25000 | 0 | 150000 | 500 | Assumed |
| employerPct | EPF, SOCSO and EIS on top | % | 15 | 0 | 30 | 0.5 | 13% + 1.75% + 0.2% for pay up to RM5,000 |

**Extra staff as traction grows**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| visitsPerHire | Add one person for every | number | 500 | 50 | 5000 | 50 | Visits a month |
| hirePay | Pay per person per month | RM | 3500 | 1700 | 15000 | 100 | Assumed; before EPF |
| firstHireMonth | Earliest month to hire | number | 25 | 1 | 61 | 1 | 25 is the start of year 3; 61 means never |

**Office and other running costs**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| officeStartMonth | Office starts in month | number | 25 | 1 | 61 | 1 | 25 is the start of year 3; 61 means never |
| officeRent | Office rent and utilities per month | RM | 3500 | 0 | 40000 | 100 | Assumed |
| officeSetup | Deposit and setup, one-off | RM | 15000 | 0 | 300000 | 1000 | Assumed; paid when the office starts |
| otherRunning | Insurance, accounting, phones per month | RM | 2000 | 0 | 40000 | 100 | Assumed; needed from day one |
| penTest | Penetration test per year | RM | 35000 | 0 | 150000 | 1000 | Spec requires one yearly; get quotes |

**Hosting**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| otherSoftwareUsd | Email, monitoring and backups per month | USD | 50 | 0 | 2000 | 5 | Assumed |
| mbPerVisit | Wound photos stored per visit | MB | 10 | 0 | 200 | 1 | Assumed |
| usdRate | Ringgit per US dollar | RM | 4.16 | 3 | 6 | 0.01 | Rate on 29 Dec 2026 |

**Dressings and products**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| consumables | Consumables billed per visit | RM | 40 | 0 | 300 | 5 | Assumed |
| boughtViaUnicsmedPct | Bought through UNICSMED | % | 70 | 0 | 100 | 5 | Assumed |
| productMarginPct | Margin over dealer price | % | 25 | 0 | 60 | 1 | Share of the price to providers |
| shippingPct | Shipping and handling | % | 8 | 0 | 30 | 1 | Share of the price to providers |

**Cost of each visit**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| gatewayPct | Payment fee, percentage | % | 1.5 | 0 | 5 | 0.1 | Market check: wallets 1.5% |
| gatewayFlat | Payment fee, flat, per payment | RM | 1 | 0 | 3 | 0.05 | Two payments per visit |
| messaging | WhatsApp, codes and maps | RM | 1.5 | 0 | 10 | 0.5 | Assumed |
| insurance | Insurance and incident reserve | RM | 3 | 0 | 30 | 0.5 | Assumed; get a broker quote |
| refundPct | Refunds and unpaid balances | % | 1.5 | 0 | 10 | 0.5 | Of the patient bill |

**Launch and funding**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| build | Build and integration, one-off | RM | 180000 | 0 | 1500000 | 5000 | Assumed; lower it if you build in AI Studio yourself |
| legal | Legal and licensing, one-off | RM | 50000 | 0 | 500000 | 5000 | Assumed |
| preLaunchMonths | Months before first visit | number | 4 | 0 | 24 | 1 | Half of year 1 running costs are paid in this time |
| funding | Money UNICSMED can commit | RM | 800000 | 0 | 5000000 | 10000 | Your decision |
| requiredReturnPct | Return UNICSMED requires per year | % | 15 | 0 | 40 | 1 | Used to discount later cash |

**Four choices** (true or false in the engine)

| Key | Label | false (base) | true | Group |
|---|---|---|---|---|
| bookingFeeOnTop | RM50 booking fee | Credited against the bill | Charged on top, kept by UNICSMED | Prices and admin charge |
| chargeOnConsumables | Admin charge on consumables | No | Yes | Prices and admin charge |
| ftSalaried | How full-time providers are paid | Per visit, less the admin charge | Monthly salary; UNICSMED keeps the fee | Full-time providers, not doctors |
| useCloudflare | Hosting company | Render | Cloudflare | Hosting |

Removed inputs: `startNurses`, `nursesJoining`, `nursesLeavingPct`, `visitsPerNurse`, `supportPer1000`, `team`, `cloud`, `overhead`. Delete every use of them.

**Existing saved scenarios** (localStorage and Firestore) must still open. Keep every value whose key still exists, use base values for the new keys, ignore removed keys, and show "Updated to the new cost model. Please check provider, team and office figures." Check that `firestore.rules` accepts the new inputs.

**Scenarios.** "Base case" uses the base values. The others change only these:

- Cautious: adminChargePct 22, startPatients 8, growthPct 5, maxPatients 120, visitsPerPatient 8, marketingPerPatient 200, ftVisits 60, ptVisits 12, build 250000, preLaunchMonths 6
- Ambitious: startPatients 25, growthPct 10, maxPatients 350, visitsPerPatient 14, marketingPerPatient 90, ftJoining 2, ptJoining 4, docJoining 1

## 3. Update the screens

- **Result names.** The engine now returns `kinds`, `unit` (the average visit), `payrollPerVisit`, `firstProfitMonth` and `breakEvenVisits` as a list for years 1 to 5. Use year 3 (`breakEvenVisits[2]`) for the main figure, labelled "visits a month to break even in year 3", and mention year 1 in the sentence under the verdict.
- **Kept per visit** is `unit.contribution - payrollPerVisit` everywhere.
- **One visit's money:** patient pays, provider keeps (`providerKeeps`), dressings, product margin, forfeited booking fees, payment fees, refunds, messages and insurance, then, only when full-timers are on salary, travel and `payrollPerVisit`, then UNICSMED keeps. It must add up exactly.
- **Milestones:** new patients, visits, extra staff, hosting, monthly result and cash to date.
- **New table, "Is there enough work for each kind of provider?"**, months 3, 6, 12, 24, 36 and 60: full-timers, their time booked, what each earns a month (`ftEarnings`), part-time nurses, their time booked, doctors, and visits lost.
- **Five-year result rows:** paid by patients, UNICSMED income, visit costs, marketing and onboarding, full-time provider salaries (only if on salary), core team and extra staff, office, hosting and software, insurance, accounting and security test (`other`), one-off costs, result before tax. `oneOff` is now its own field in each month, including month 0 when there are no months before launch, so remove any code that adds it separately.
- **Hosting:** under the hosting choice, show the monthly cost at months 1, 36 and 60 for both companies.
- **Actual results:** track full-timers, part-time nurses and doctors separately.
- **Excel and PDF:** carry all the new inputs, columns and tables.
- **Notes tab:** add that founders handle all bookings and emergencies until the first hire; that doctors and nurses with a day job may need their employer's permission; and that a lawyer must confirm what the data protection law requires when health records and photos are held abroad.

## 4. Seven viability tests

1. **Each visit makes money:** `unit.contribution - payrollPerVisit` > 0
2. **A patient is worth at least 3 times the cost to win them:** `patientValue` >= 3 × `marketingPerPatient`, or marketing is 0
3. **Monthly profit holds by month 36, after the year 3 cost increase:** `breakEvenMonth` is not null and <= 36. Also show `firstProfitMonth`.
4. **The money committed covers the deepest point:** `fundingNeeded` <= `funding`
5. **Beats the required yearly return:** `npv` >= 0
6. **Pay per visit is high enough:** `kinds.nurse.providerKeeps` >= `minNursePay`, and `kinds.doctor.providerKeeps` >= `minDoctorPay` when any visits need a doctor
7. **Full-timers can earn a living by month 12:** `ftEarnings` in month 12 >= `ftIncome`, or they are on salary

The verdict rule is unchanged: `npv` below 0 is "Not viable as set", all seven passing is "Viable", anything else is "Viable with fixes".

## 5. Profit drivers and risk simulation

Drivers, higher is better: `feeScale`, `adminChargePct`, `visitsPerPatient`, `startPatients`, `growthPct`, `maxPatients`, `visitsPerHire`, `ftJoining`, `ptJoining`, `productMarginPct`. Lower is better: `marketingPerPatient`, `officeHoursPct`, `build`, `penTest`, `officeRent`, and "Core team pay, years 3 to 5", which moves `teamY3`, `teamY4` and `teamY5` together.

Risk ranges, as largest fall and largest rise: `feeScale` 12% and 12%; `startPatients` and `maxPatients` 40% and 40%; `growthPct` 40% and 30%; `visitsPerPatient`, `ftJoining` and `ptJoining` 35% and 35%; `ftVisits` 30% and 20%; `ptVisits` 40% and 30%; `marketingPerPatient` 20% and 50%; `hirePay` 10% and 30%; `build` and `otherRunning` 10% and 50%; `legal` 10% and 60%; `preLaunchMonths` 10% and 80%, rounded to whole months; and one shared factor of 10% and 40% for all five years of core team pay.

## 6. Tests

Replace the old expected values with these. Allow 0.01 for contribution and 1 for the other figures. `breakEvenVisits` is shown for year 3.

| Case | unit.contribution | breakEvenVisits[2] | firstProfitMonth | breakEvenMonth | paybackMonth | fundingNeeded | fiveYearCash | npv |
|---|---|---|---|---|---|---|---|---|
| Cautious | 37.53 | 5959 | null | null | null | 1671641 | -1671641 | -1184465 |
| Base case | 43.23 | 1082 | 10 | 26 | 37 | 323081 | 642739 | 257653 |
| Ambitious | 43.19 | 985 | 2 | 2 | 18 | 293318 | 4257881 | 2542329 |
| Base, ftSalaried true | 160.32 | 331 | 15 | 15 | 26 | 368098 | 5818830 | 3273078 |
| Base, useCloudflare true | 43.23 | 1050 | 10 | 26 | 36 | 319620 | 693749 | 289818 |
| Base, preLaunchMonths 0 | 43.23 | 1082 | 10 | 26 | 36 | 299768 | 666052 | 300050 |
| Base, ftJoining 0.5 | 43.38 | 1063 | 10 | 26 | 42 | 322481 | 264606 | 40606 |

Also test that:

- monthly `net` values add up to `fiveYearCash` in every case, including `preLaunchMonths` 0
- in every month, visits done plus visits lost equal demand
- `office` is 0 and `hires` is 0 in months 1 to 24 of the base case
- a scenario saved with the old inputs opens without errors

## 7. Hosting this app

Make the production build ready for either company, and add short README steps for each:

- **Render:** a static site with build command and publish folder `dist`.
- **Cloudflare:** Workers static assets or Pages, publishing `dist`.

Send all page addresses to `index.html`. Keep Firebase sign-in working by listing the new web address under Firebase Authentication's authorised domains.

Finish by running the type check, all tests and the production build, and show me the results.
