import { describe, it, expect } from 'vitest';
import { partnerCommission, simulate, visitEconomics } from '../src/engine.ts';
import type { Inputs } from '../src/engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS } from '../src/constants/presets.ts';
import { sanitizeInputs } from '../src/utils/storage.ts';

const CAUTIOUS_INPUTS: Inputs = {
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

const AMBITIOUS_INPUTS: Inputs = {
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

describe('Core Simulation Engine & Prompt 7 Test Cases', () => {
  it('Case 1: Cautious Case matches expected commercial figures', () => {
    const res = simulate(CAUTIOUS_INPUTS);
    expect(res.unit.contribution).toBeCloseTo(37.53, 1);
    expect(Math.round(res.breakEvenVisits[2]!)).toBe(1551);
    expect(res.firstProfitMonth).toBeNull();
    expect(res.breakEvenMonth).toBeNull();
    expect(res.paybackMonth).toBeNull();
    expect(Math.round(res.fundingNeeded)).toBe(1593122);
    expect(Math.round(res.fiveYearCash)).toBe(-1593122);
    expect(Math.round(res.npv)).toBe(-1129900);
  });

  it('Case 2: Base Case matches expected commercial figures', () => {
    const res = simulate(BASE_INPUTS);
    expect(res.unit.contribution).toBeCloseTo(43.23, 1);
    expect(Math.round(res.breakEvenVisits[2]!)).toBe(1373);
    expect(res.firstProfitMonth).toBe(2);
    expect(res.breakEvenMonth).toBe(26);
    expect(res.paybackMonth).toBe(37);
    expect(Math.round(res.fundingNeeded)).toBe(291907);
    expect(Math.round(res.fiveYearCash)).toBe(524479);
    expect(Math.round(res.npv)).toBe(209508);
  });

  it('Case 3: Ambitious Case matches expected commercial figures', () => {
    const res = simulate(AMBITIOUS_INPUTS);
    expect(res.unit.contribution).toBeCloseTo(42.73, 1);
    expect(Math.round(res.breakEvenVisits[2]!)).toBe(1857);
    expect(res.firstProfitMonth).toBe(1);
    expect(res.breakEvenMonth).toBe(1);
    expect(res.paybackMonth).toBe(15);
    expect(Math.round(res.fundingNeeded)).toBe(290713);
    expect(Math.round(res.fiveYearCash)).toBe(3378055);
    expect(Math.round(res.npv)).toBe(2019077);
  });

  it('Case 4: Salaried Full-timers significantly increases contribution and cash', () => {
    const res = simulate({ ...BASE_INPUTS, ftSalaried: true });
    expect(res.unit.contribution).toBeCloseTo(151.94, 1);
    expect(Math.round(res.breakEvenVisits[2]!)).toBe(468);
    expect(res.firstProfitMonth).toBe(1);
    expect(res.paybackMonth).toBe(13);
    expect(Math.round(res.fiveYearCash)).toBe(6118681);
    expect(Math.round(res.npv)).toBe(3650380);
  });

  it('Case 5: Cloudflare hosting lowers cost and increases 5-year cash', () => {
    const res = simulate({ ...BASE_INPUTS, useCloudflare: true });
    expect(Math.round(res.breakEvenVisits[2]!)).toBe(1355);
    expect(Math.round(res.fiveYearCash)).toBe(573167);
    expect(Math.round(res.npv)).toBe(240277);
  });

  it('Case 6: No Pre-launch months saves upfront runway', () => {
    const res = simulate({ ...BASE_INPUTS, preLaunchMonths: 0 });
    expect(Math.round(res.fundingNeeded)).toBe(268593);
    expect(Math.round(res.fiveYearCash)).toBe(547792);
  });

  it('Invariants: Monthly net sum matches fiveYearCash', () => {
    const res = simulate(BASE_INPUTS);
    const sumNet = Math.round(res.months.reduce((acc, m) => acc + m.net, 0));
    expect(Math.abs(sumNet - Math.round(res.fiveYearCash))).toBeLessThanOrEqual(1);
  });

  it('Invariants: Demand equals visits completed plus visits lost in every month', () => {
    const res = simulate(BASE_INPUTS);
    for (const m of res.months) {
      if (m.m <= 0) continue;
      const totalLost = m.lostOfficeHours + m.lostAfterHours + m.lostDoctor;
      expect(m.visits + totalLost).toBeCloseTo(m.demand, 4);
    }
  });

  it('Invariants: Base case office rent and staff hires are zero in months 1 to 24', () => {
    const res = simulate(BASE_INPUTS);
    const m1to24 = res.months.filter((m) => m.m >= 1 && m.m <= 24);
    expect(m1to24.every((m) => m.office === 0)).toBe(true);
    expect(m1to24.every((m) => m.hires === 0)).toBe(true);
  });

  it('Invariants: partnerCommission formula returns 8750 for base inputs, 10 partners, 1000 visits, 50 base', () => {
    const comm = partnerCommission(BASE_INPUTS, 10, 1000, 50);
    expect(comm).toBe(8750);
  });

  it('Invariants: sanitizeInputs migrates legacy field names without crashing', () => {
    const legacy = {
      basicFee: 150,
      startNurses: 8,
      nursesJoining: 1.5,
      marketingPerPatient: 135,
      team: 12000,
    };
    const { inputs, wasMigrated } = sanitizeInputs(legacy);
    expect(wasMigrated).toBe(true);
    expect(inputs.basicFee).toBe(150);
    expect(inputs.patientCost).toBe(135);
    expect(inputs.bookingFee).toBe(50);
  });
});
