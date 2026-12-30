export type Inputs = {
  basicFee: number; advancedFee: number; specialistFee: number; assessmentFee: number;
  basicSharePct: number; advancedSharePct: number; adminChargePct: number; minNursePay: number;
  startPatients: number; growthPct: number; maxPatients: number; visitsPerPatient: number;
  visitsPerMonth: number; marketingPerPatient: number; lateCancelPct: number;
  startNurses: number; nursesJoining: number; nursesLeavingPct: number; visitsPerNurse: number; onboardingCost: number;
  consumables: number; boughtViaUnicsmedPct: number; productMarginPct: number; shippingPct: number;
  gatewayPct: number; gatewayFlat: number; messaging: number; insurance: number; refundPct: number; supportPer1000: number;
  team: number; cloud: number; overhead: number; penTest: number; build: number; legal: number;
  preLaunchMonths: number; funding: number; requiredReturnPct: number;
  bookingFeeOnTop: boolean; chargeOnConsumables: boolean;
  feeScale: number; // always 1 in the UI; used by sensitivity and risk runs to scale all four fees
};

export type Month = {
  m: number; newPatients: number; demand: number; visits: number; nurses: number; utilisation: number;
  billings: number; income: number; visitCosts: number; marketing: number; fixed: number; net: number; cumulative: number;
};

const BOOKING_FEE = 50;
const FORFEIT_SHARE = 0.5; // UNICSMED's half of a forfeited booking fee

export function unitEconomics(s: Inputs) {
  const basic = Math.min(100, s.basicSharePct) / 100;
  const advanced = Math.min(1 - basic, s.advancedSharePct / 100);
  const followUpFee = (basic * s.basicFee + advanced * s.advancedFee + (1 - basic - advanced) * s.specialistFee) * s.feeScale;
  const v = Math.max(1, s.visitsPerPatient);
  const avgFee = (s.assessmentFee * s.feeScale + followUpFee * (v - 1)) / v;
  const charge = s.adminChargePct / 100;
  const onTop = s.bookingFeeOnTop ? BOOKING_FEE : 0;
  const patientPays = avgFee + s.consumables + onTop;
  const commission = avgFee * charge + (s.chargeOnConsumables ? s.consumables * charge : 0);
  const productMargin = s.consumables * (s.boughtViaUnicsmedPct / 100) * (s.productMarginPct - s.shippingPct) / 100;
  const late = s.lateCancelPct / 100;
  const latePerVisit = late / (1 - late); // late cancellations per completed visit
  const forfeitGross = latePerVisit * BOOKING_FEE * FORFEIT_SHARE;
  const forfeitNet = forfeitGross - latePerVisit * (BOOKING_FEE * s.gatewayPct / 100 + s.gatewayFlat);
  const gateway = patientPays * s.gatewayPct / 100 + 2 * s.gatewayFlat; // booking fee, then balance
  const refunds = patientPays * s.refundPct / 100;
  const support = s.supportPer1000 / 1000;
  const contribution = commission + productMargin + onTop + forfeitNet - gateway - refunds - s.messaging - s.insurance - support;
  const income = commission + productMargin + onTop + forfeitGross;
  const nurseKeeps = avgFee - commission;
  return { avgFee, patientPays, commission, productMargin, forfeitNet, gateway, refunds, support, contribution, income, nurseKeeps };
}

export function simulate(s: Inputs) {
  const unit = unitEconomics(s);
  const v = Math.max(1, s.visitsPerPatient);
  const perMonth = Math.max(1, s.visitsPerMonth);
  const cohortMonths = Math.ceil(v / perMonth);
  const fixedMonthly = s.team + s.cloud + s.overhead + s.penTest / 12;
  const discount = Math.pow(1 + s.requiredReturnPct / 100, 1 / 12);
  const oneOff = s.build + s.legal + s.penTest + s.startNurses * s.onboardingCost;
  const months: Month[] = [];
  const arrivals: number[] = [];
  let cumulative = 0, npv = 0, lowest = 0, lowestMonth = 0, k = 0;
  let breakEvenMonth: number | null = null, paybackMonth: number | null = null;

  const record = (row: Omit<Month, 'cumulative'>) => {
    cumulative += row.net;
    npv += row.net / Math.pow(discount, k++);
    if (cumulative < lowest) { lowest = cumulative; lowestMonth = row.m; }
    months.push({ ...row, cumulative });
  };

  if (s.preLaunchMonths < 1) { cumulative = -oneOff; npv = -oneOff; lowest = -oneOff; }
  for (let i = 0; i < s.preLaunchMonths; i++) {
    const fixed = fixedMonthly / 2 + (i === 0 ? oneOff : 0); // half of running costs before launch
    record({ m: i - s.preLaunchMonths + 1, newPatients: 0, demand: 0, visits: 0, nurses: 0, utilisation: 0,
      billings: 0, income: 0, visitCosts: 0, marketing: 0, fixed, net: -fixed });
  }

  let nurses = s.startNurses;
  for (let m = 1; m <= 60; m++) {
    const newPatients = Math.min(s.maxPatients, s.startPatients * Math.pow(1 + s.growthPct / 100, m - 1));
    arrivals.push(newPatients);
    let demand = 0;
    for (let j = 0; j < cohortMonths && j < m; j++) demand += arrivals[m - 1 - j] * Math.min(perMonth, v - j * perMonth);
    if (m > 1) nurses = nurses * (1 - s.nursesLeavingPct / 100) + s.nursesJoining;
    const capacity = nurses * s.visitsPerNurse;
    const visits = Math.min(demand, capacity); // demand above capacity is lost
    const marketing = newPatients * s.marketingPerPatient + (m > 1 ? s.nursesJoining * s.onboardingCost : 0);
    const net = visits * unit.contribution - marketing - fixedMonthly;
    // Both months only count if never lost again within the 60 months
    if (net >= 0) { breakEvenMonth ??= m; } else breakEvenMonth = null;
    record({ m, newPatients, demand, visits, nurses, utilisation: demand / (capacity || 1),
      billings: visits * unit.patientPays, income: visits * unit.income,
      visitCosts: visits * (unit.income - unit.contribution), marketing, fixed: fixedMonthly, net });
    if (cumulative >= 0) { paybackMonth ??= m; } else paybackMonth = null;
  }

  const afterMarketing = unit.contribution - s.marketingPerPatient / v;
  return {
    unit, months, fixedMonthly, oneOff, npv, breakEvenMonth, paybackMonth, lowestMonth,
    fundingNeeded: -lowest, fiveYearCash: cumulative, patientValue: unit.contribution * v,
    breakEvenVisits: afterMarketing > 0 ? (fixedMonthly + s.nursesJoining * s.onboardingCost) / afterMarketing : null,
  };
}
