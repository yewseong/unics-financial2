export type Inputs = {
  // Prices
  basicFee: number; advancedFee: number; specialistFee: number; assessmentFee: number;
  basicSharePct: number; advancedSharePct: number; adminChargePct: number; minNursePay: number;
  bookingFee: number; bookingFeeOnTop: boolean; chargeOnConsumables: boolean;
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
  commissionBase: number; // 0 = the booking fee, 1 = the visit fee, 2 = UNICSMED's admin charge
  tier1Pct: number; tier2Pct: number; tier3Pct: number; tier2From: number; tier3From: number;
  // Full-time providers (not doctors)
  ftStart: number; ftLeavingPct: number; ftVisits: number; ftIncome: number; ftSalaried: boolean; travelPay: number;
  // Part-time providers, after work hours
  ptStart: number; ptLeavingPct: number; ptVisits: number;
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
  m: number; newPatients: number; paidPatients: number; freePatients: number; newNurses: number; partnerNurses: number;
  partners: number; activePartnerNurses: number; partnerVisits: number; affiliate: number; patientMarketing: number; nurseMarketing: number; demand: number; visits: number;
  ftVisits: number; ptVisits: number; docVisits: number; lostOfficeHours: number; lostAfterHours: number; lostDoctor: number;
  ft: number; pt: number; doctors: number; ftBooked: number; ptBooked: number; docBooked: number; ftEarnings: number;
  hires: number; team: number; office: number; hosting: number; other: number; ftPayroll: number; oneOff: number;
  billings: number; income: number; visitCosts: number; net: number; cumulative: number;
};

const FORFEIT_SHARE = 0.5; // UNICSMED's half of a forfeited booking fee

// One visit. 'nurse' = paid per visit, 'doctor' = part-time doctor, 'salaried' = employed full-time provider
export function visitEconomics(s: Inputs, kind: 'nurse' | 'doctor' | 'salaried') {
  const basic = Math.min(100, s.basicSharePct) / 100;
  const advanced = Math.min(1 - basic, s.advancedSharePct / 100);
  const followUp = basic * s.basicFee + advanced * s.advancedFee + (1 - basic - advanced) * s.specialistFee;
  const v = Math.max(1, s.visitsPerPatient);
  const fee = (kind === 'doctor' ? s.doctorFee : (s.assessmentFee + followUp * (v - 1)) / v) * s.feeScale;
  const charge = kind === 'salaried' ? 1 : (kind === 'doctor' ? s.doctorChargePct : s.adminChargePct) / 100;
  const onTop = s.bookingFeeOnTop ? s.bookingFee : 0;
  const hasBooking = s.bookingFee > 0 ? 1 : 0; // with no booking fee there is one payment, not two
  const patientPays = fee + s.consumables + onTop;
  const commission = fee * charge + (s.chargeOnConsumables && kind !== 'salaried' ? s.consumables * charge : 0);
  const bought = kind === 'salaried' ? 1 : s.boughtViaUnicsmedPct / 100;
  const productMargin = s.consumables * bought * (s.productMarginPct - s.shippingPct) / 100;
  const late = Math.min(0.95, s.lateCancelPct / 100);
  const latePerVisit = late / (1 - late); // late cancellations per completed visit
  const forfeitGross = latePerVisit * s.bookingFee * FORFEIT_SHARE;
  const forfeitNet = forfeitGross - latePerVisit * (s.bookingFee * s.gatewayPct / 100 + hasBooking * s.gatewayFlat);
  const gateway = patientPays * s.gatewayPct / 100 + (1 + hasBooking) * s.gatewayFlat; // booking fee, then balance
  const refunds = patientPays * s.refundPct / 100;
  const travel = kind === 'salaried' ? s.travelPay : 0; // self-employed providers pay their own travel
  const contribution = commission + productMargin + onTop + forfeitNet - gateway - refunds - s.messaging - s.insurance - travel;
  const income = commission + productMargin + onTop + forfeitGross;
  return { fee, patientPays, commission, productMargin, forfeitNet, gateway, refunds, travel, contribution, income, providerKeeps: fee - commission };
}

// A few partners bring most of the bookings: 20% of partners bring 60%, the next 30% bring 30%, the rest bring 10%
const PARTNER_SPREAD = [[0.2, 0.6], [0.3, 0.3], [0.5, 0.1]];

// One month of partner commission. Each partner's own bookings that month set the rate for all of them
export function partnerCommission(s: Inputs, partners: number, visits: number, feeBase: number) {
  if (partners <= 0 || visits <= 0) return 0;
  return PARTNER_SPREAD.reduce((total, [people, bookings]) => {
    const each = visits * bookings / (partners * people);
    const pct = each >= s.tier3From ? s.tier3Pct : each >= s.tier2From ? s.tier2Pct : s.tier1Pct;
    return total + visits * bookings * feeBase * pct / 100;
  }, 0);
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
  const budgets = [s.patientBudgetY1, s.patientBudgetY2, s.patientBudgetY3, s.patientBudgetY4, s.patientBudgetY5];
  const ftShare = s.ftSharePct / 100;
  const feeBase = [s.bookingFee, kinds.nurse.fee, kinds.nurse.commission][s.commissionBase] ?? s.bookingFee;
  const months: Month[] = [];
  const arrivals: number[] = [];
  let cumulative = 0, npv = 0, lowest = 0, lowestMonth = 0, k = 0;
  let breakEvenMonth: number | null = null, paybackMonth: number | null = null, firstProfitMonth: number | null = null;

  const record = (row: Omit<Month, 'cumulative' | 'net'>) => {
    const net = row.income - row.visitCosts - row.affiliate - row.patientMarketing - row.nurseMarketing - row.team - row.office - row.hosting - row.other - row.ftPayroll - row.oneOff;
    cumulative += net;
    npv += net / Math.pow(discount, k++);
    if (cumulative < lowest) { lowest = cumulative; lowestMonth = row.m; }
    months.push({ ...row, net, cumulative });
    return net;
  };

  const none = { newPatients: 0, paidPatients: 0, freePatients: 0, newNurses: 0, partnerNurses: 0, partners: 0, activePartnerNurses: 0, partnerVisits: 0, affiliate: 0,
    patientMarketing: 0, nurseMarketing: 0, demand: 0, visits: 0, ftVisits: 0, ptVisits: 0, docVisits: 0, lostOfficeHours: 0, lostAfterHours: 0,
    lostDoctor: 0, ft: 0, pt: 0, doctors: 0, ftBooked: 0, ptBooked: 0, docBooked: 0, ftEarnings: 0, hires: 0, office: 0, ftPayroll: 0,
    billings: 0, income: 0, visitCosts: 0 };
  const pre = Math.max(0, Math.round(s.preLaunchMonths));
  // With no months before launch, the one-off costs are recorded as month 0
  if (pre < 1) record({ ...none, m: 0, team: 0, hosting: 0, other: 0, oneOff });
  for (let i = 0; i < pre; i++) { // half of year 1 running costs before launch
    record({ ...none, m: i - pre + 1, team: teamPay[0] / 2, hosting: hostingUsd(s, 0, 0) * s.usdRate, other: steady / 2, oneOff: i === 0 ? oneOff : 0 });
  }

  let ft = s.ftStart, pt = s.ptStart, doctors = s.docStart, partnerFt = 0, partnerPt = 0;
  let partners = s.affiliates ? s.partnersStart : 0, affiliateTotal = 0, totalVisits = 0, ftTotal = 0, docTotal = 0, payrollTotal = 0;
  for (let m = 1; m <= 60; m++) {
    const year = Math.ceil(m / 12);
    // Patients: free ones first, then the budget buys more at the cost per conversion, up to the ceiling
    const freePatients = Math.min(s.maxPatients, s.freePatients * Math.pow(1 + s.freeGrowthPct / 100, m - 1));
    const cost = Math.max(1, s.patientCost);
    const paidPatients = Math.min(budgets[year - 1] / cost, s.maxPatients - freePatients);
    const newPatients = freePatients + paidPatients;
    const patientMarketing = paidPatients * cost; // money beyond the ceiling is not spent
    arrivals.push(newPatients);
    let demand = 0;
    for (let j = 0; j < cohortMonths && j < m; j++) demand += arrivals[m - 1 - j] * Math.min(perMonth, v - j * perMonth);
    let directNurses = 0, partnerNurses = 0, nurseMarketing = 0;
    if (m > 1) {
      // Nurses: bought directly at the cost per conversion, or brought in by partners
      const nurseBudget = year <= 2 ? s.nurseBudgetEarly : s.nurseBudgetLater;
      directNurses = nurseBudget / Math.max(1, s.nurseCost);
      partnerNurses = partners * s.nursesPerPartner;
      const joined = directNurses + partnerNurses, stayFt = 1 - s.ftLeavingPct / 100, stayPt = 1 - s.ptLeavingPct / 100;
      ft = ft * stayFt + joined * ftShare;
      pt = pt * stayPt + joined * (1 - ftShare);
      partnerFt = partnerFt * stayFt + partnerNurses * ftShare;
      partnerPt = partnerPt * stayPt + partnerNurses * (1 - ftShare);
      if (s.affiliates) partners = partners * (1 - s.partnersLeavingPct / 100) + s.partnersJoining;
      nurseMarketing = nurseBudget + s.docJoining * s.doctorCost + (joined + s.docJoining) * s.onboardingCost;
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
    // Commission is due on every visit done by a nurse a partner brought in, for as long as that nurse is active
    const partnerVisits = (ft > 0 ? ftVisits * partnerFt / ft : 0) + (pt > 0 ? ptVisits * partnerPt / pt : 0);
    const affiliate = partnerCommission(s, partners, partnerVisits, feeBase);
    affiliateTotal += affiliate;
    const hires = m >= s.firstHireMonth ? Math.floor(visits / Math.max(1, s.visitsPerHire)) : 0;
    const ftPayroll = s.ftSalaried ? ft * s.ftIncome * onCost : 0;
    payrollTotal += ftPayroll;
    const net = record({
      m, newPatients, paidPatients, freePatients, newNurses: directNurses + partnerNurses, partnerNurses, partners,
      activePartnerNurses: partnerFt + partnerPt, partnerVisits, affiliate,
      patientMarketing, nurseMarketing, demand, visits, ftVisits, ptVisits, docVisits,
      lostOfficeHours: wantOffice - office, lostAfterHours: wantAfter - ftAfter - ptVisits, lostDoctor: wantDoctor - docVisits,
      ft, pt, doctors, ftBooked: ftVisits / (ftCap || 1), ptBooked: ptVisits / (ptCap || 1), docBooked: docVisits / (docCap || 1),
      ftEarnings: s.ftSalaried ? s.ftIncome : (ft > 0 ? ftVisits * kinds.nurse.providerKeeps / ft : 0),
      hires, team: teamPay[year - 1] + hires * s.hirePay * onCost,
      office: m >= s.officeStartMonth ? s.officeRent : 0,
      hosting: hostingUsd(s, visits, totalVisits) * s.usdRate, other: steady, ftPayroll,
      oneOff: m === s.officeStartMonth ? s.officeSetup : 0,
      billings: sum('patientPays'), income, visitCosts: income - sum('contribution'),
    });
    if (net >= 0) { firstProfitMonth ??= m; breakEvenMonth ??= m; } else breakEvenMonth = null; // must hold to month 60
    if (cumulative >= 0) { paybackMonth ??= m; } else paybackMonth = null;
  }

  // Average visit over five years, weighted by who did the visits
  const t = totalVisits || 1, wDoc = totalVisits ? docTotal / t : 0, wSal = s.ftSalaried ? ftTotal / t : 0, wNurse = 1 - wDoc - wSal;
  const unit = Object.fromEntries((Object.keys(kinds.nurse) as (keyof typeof kinds.nurse)[])
    .map(key => [key, kinds.nurse[key] * wNurse + kinds.doctor[key] * wDoc + kinds.salaried[key] * wSal])) as typeof kinds.nurse;
  const payrollPerVisit = payrollTotal / t, affiliatePerVisit = affiliateTotal / t;
  const keptPerVisit = unit.contribution - payrollPerVisit - affiliatePerVisit;

  // Visits a month needed to cover each year's costs
  const breakEvenVisits = [1, 2, 3, 4, 5].map(y => {
    const rows = months.filter(r => r.m > 12 * (y - 1) && r.m <= 12 * y);
    const fixed = rows.reduce((a, r) => a + r.team - r.hires * s.hirePay * onCost + r.office + r.hosting + r.other + r.patientMarketing + r.nurseMarketing, 0) / 12;
    const hirePerVisit = 12 * y > s.firstHireMonth ? s.hirePay * onCost / Math.max(1, s.visitsPerHire) : 0;
    const left = keptPerVisit - hirePerVisit;
    return left > 0 ? fixed / left : null;
  });
  const all = (key: 'demand' | 'visits') => months.reduce((a, r) => a + r[key], 0);
  return {
    kinds, unit, payrollPerVisit, affiliatePerVisit, keptPerVisit, lostPct: 100 * (1 - all('visits') / (all('demand') || 1)), months, oneOff, npv, breakEvenMonth, firstProfitMonth, paybackMonth, lowestMonth, breakEvenVisits,
    fundingNeeded: -lowest, fiveYearCash: cumulative, patientValue: keptPerVisit * v,
  };
}
