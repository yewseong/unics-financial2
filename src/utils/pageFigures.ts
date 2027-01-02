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

// Nurses and doctors against patients under care in one month. A patient is under care from the first visit to the last
export function careRatio(s: Inputs, r: Result, m: number) {
  const row = at(r, m), people = row.ft + row.pt + row.doctors;
  const months = Math.ceil(Math.max(1, s.visitsPerPatient) / Math.max(1, s.visitsPerMonth));
  const patients = total(r, 'newPatients', Math.max(1, m - months + 1), m);
  const each = people > 0 ? patients / people : 0;
  return { people, patients, each, text: `1 : ${each.toFixed(1)}` };
}
