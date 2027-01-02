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
  { id: 'visits', group: 'revenue', label: 'Visits per patient', format: 'number', keys: ['visitsPerPatient', 'visitsPerMonth'],
    value: (s) => s.visitsPerPatient, worse: (s) => scale(s, ['visitsPerPatient'], 0.9) },
  { id: 'fee', group: 'revenue', label: 'Average visit fee', format: 'money',
    keys: ['basicFee', 'advancedFee', 'specialistFee', 'assessmentFee', 'doctorFee', 'basicSharePct', 'advancedSharePct', 'doctorSharePct'],
    value: (_s, r) => r.unit.fee, worse: () => ({ feeScale: 0.9 }) },
  { id: 'charge', group: 'revenue', label: 'Admin charge', format: 'percent', keys: ['adminChargePct', 'doctorChargePct'],
    value: (s) => s.adminChargePct, worse: (s) => scale(s, ['adminChargePct'], 0.9) },
  { id: 'unpaid', group: 'revenue', label: 'Unpaid new patients, month 12', format: 'decimal', keys: ['freePatients', 'freeGrowthPct'],
    value: (_s, r) => at(r, 12).freePatients, worse: (s) => scale(s, ['freePatients'], 0.9) },
  { id: 'ceiling', group: 'revenue', label: 'Most new patients a month', format: 'number', keys: ['maxPatients'],
    value: (s) => s.maxPatients, worse: (s) => scale(s, ['maxPatients'], 0.9) },
  { id: 'capacity', group: 'revenue', label: 'Visits nurses can cover, month 24', format: 'number',
    keys: ['ftVisits', 'ptVisits', 'ftStart', 'ptStart', 'ftSharePct', 'ftLeavingPct', 'ptLeavingPct', 'nurseCost', 'nurseBudgetEarly',
      'nurseBudgetLater', 'nursesPerPartner', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'officeHoursPct'],
    value: (s, r) => at(r, 24).ft * s.ftVisits + at(r, 24).pt * s.ptVisits, worse: (s) => scale(s, ['ftVisits', 'ptVisits'], 0.9) },
  { id: 'patientCost', group: 'cost', label: 'Cost per new patient', format: 'money', keys: ['patientCost'],
    value: (s) => s.patientCost, worse: (s) => scale(s, ['patientCost'], 1.1) },
  { id: 'marketing', group: 'cost', label: 'Patient marketing a month, average', format: 'money', keys: [...BUDGET],
    value: (s) => mean(s, BUDGET), worse: (s) => scale(s, BUDGET, 0.9) },
  { id: 'team', group: 'cost', label: 'Core team pay a month, average', format: 'money', keys: [...TEAM, 'employerPct'],
    value: (s) => mean(s, TEAM), worse: (s) => scale(s, TEAM, 1.1) },
  { id: 'build', group: 'cost', label: 'Build cost', format: 'money', keys: ['build'],
    value: (s) => s.build, worse: (s) => scale(s, ['build'], 1.1) },
  { id: 'commission', group: 'cost', label: 'Partner commission, Bronze', format: 'percent',
    keys: ['tier1Pct', 'tier2Pct', 'tier3Pct', 'tier2From', 'tier3From', 'affiliates', 'commissionBase'],
    value: (s) => (s.affiliates ? s.tier1Pct : 0), worse: (s) => scale(s, ['tier1Pct', 'tier2Pct', 'tier3Pct'], 1.1) },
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
