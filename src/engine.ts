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
