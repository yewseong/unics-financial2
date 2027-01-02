import { Inputs, simulate } from '../engine.ts';
import { RiskResult } from '../types.ts';

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleTriangular(rng: () => number, fall: number, rise: number, uncertaintyScale: number) {
  const f = fall * uncertaintyScale;
  const r = rise * uncertaintyScale;
  const a = Math.max(0.01, 1 - f);
  const b = 1 + r;
  const c = 1.0;
  const fc = (c - a) / (b - a);
  const u = rng();
  if (u < fc) {
    return a + Math.sqrt(u * (b - a) * (c - a));
  } else {
    return b - Math.sqrt((1 - u) * (b - a) * (b - c));
  }
}

export function runRiskSimulation(
  base: Inputs,
  uncertaintyMultiplier: number = 1.0,
  simCount: number = 2000
): RiskResult {
  // Fixed seed ensures reproducible results for the same base inputs
  const rng = mulberry32(19840924);
  const cashOutcomes: number[] = new Array(simCount);
  let positiveCount = 0;
  let fundedCount = 0;

  for (let i = 0; i < simCount; i++) {
    const feeScaleFactor = sampleTriangular(rng, 0.12, 0.12, uncertaintyMultiplier);
    const freePatientsFactor = sampleTriangular(rng, 0.40, 0.40, uncertaintyMultiplier);
    const maxPatientsFactor = sampleTriangular(rng, 0.40, 0.40, uncertaintyMultiplier);
    const partnersJoiningFactor = sampleTriangular(rng, 0.40, 0.40, uncertaintyMultiplier);
    const freeGrowthPctFactor = sampleTriangular(rng, 0.40, 0.30, uncertaintyMultiplier);
    const ptVisitsFactor = sampleTriangular(rng, 0.40, 0.30, uncertaintyMultiplier);
    const visitsPerPatientFactor = sampleTriangular(rng, 0.35, 0.35, uncertaintyMultiplier);
    const patientCostFactor = sampleTriangular(rng, 0.25, 0.60, uncertaintyMultiplier);
    const nurseCostFactor = sampleTriangular(rng, 0.20, 0.60, uncertaintyMultiplier);
    const nursesPerPartnerFactor = sampleTriangular(rng, 0.50, 0.40, uncertaintyMultiplier);
    const ftVisitsFactor = sampleTriangular(rng, 0.30, 0.20, uncertaintyMultiplier);
    const hirePayFactor = sampleTriangular(rng, 0.10, 0.30, uncertaintyMultiplier);
    const buildFactor = sampleTriangular(rng, 0.10, 0.50, uncertaintyMultiplier);
    const otherRunningFactor = sampleTriangular(rng, 0.10, 0.50, uncertaintyMultiplier);
    const legalFactor = sampleTriangular(rng, 0.10, 0.60, uncertaintyMultiplier);
    const preLaunchFactor = sampleTriangular(rng, 0.10, 0.80, uncertaintyMultiplier);
    const sharedTeamFactor = sampleTriangular(rng, 0.10, 0.40, uncertaintyMultiplier);

    const perturbed: Inputs = {
      ...base,
      feeScale: base.feeScale * feeScaleFactor,
      freePatients: Math.max(0, base.freePatients * freePatientsFactor),
      maxPatients: Math.max(10, base.maxPatients * maxPatientsFactor),
      partnersJoining: Math.max(0, base.partnersJoining * partnersJoiningFactor),
      freeGrowthPct: Math.max(0, base.freeGrowthPct * freeGrowthPctFactor),
      ptPerDay: Math.max(0.1, base.ptPerDay * ptVisitsFactor),
      visitsPerPatient: Math.max(1, base.visitsPerPatient * visitsPerPatientFactor),
      patientCost: Math.max(5, base.patientCost * patientCostFactor),
      nurseCost: Math.max(5, base.nurseCost * nurseCostFactor),
      nursesPerPartner: Math.max(0, base.nursesPerPartner * nursesPerPartnerFactor),
      ftPerDay: Math.max(0.1, base.ftPerDay * ftVisitsFactor),
      hirePay: Math.max(0, base.hirePay * hirePayFactor),
      build: Math.max(0, base.build * buildFactor),
      otherRunning: Math.max(0, base.otherRunning * otherRunningFactor),
      legal: Math.max(0, base.legal * legalFactor),
      preLaunchMonths: Math.max(0, Math.round(base.preLaunchMonths * preLaunchFactor)),
      teamY1: Math.max(0, Math.round(base.teamY1 * sharedTeamFactor)),
      teamY2: Math.max(0, Math.round(base.teamY2 * sharedTeamFactor)),
      teamY3: Math.max(0, Math.round(base.teamY3 * sharedTeamFactor)),
      teamY4: Math.max(0, Math.round(base.teamY4 * sharedTeamFactor)),
      teamY5: Math.max(0, Math.round(base.teamY5 * sharedTeamFactor)),
    };

    const sim = simulate(perturbed);
    cashOutcomes[i] = sim.fiveYearCash;
    if (sim.fiveYearCash >= 0) positiveCount++;
    if (sim.fundingNeeded <= base.funding) fundedCount++;
  }

  cashOutcomes.sort((a, b) => a - b);

  const p10 = cashOutcomes[Math.floor(simCount * 0.1)];
  const median = cashOutcomes[Math.floor(simCount * 0.5)];
  const p90 = cashOutcomes[Math.floor(simCount * 0.9)];

  const rawPercent = (positiveCount / simCount) * 100;
  let chanceText = '';
  let displayChance = Math.round(rawPercent);

  if (rawPercent > 99) {
    chanceText = 'Over 99 in 100 chance of getting the money back in five years';
    displayChance = 99;
  } else if (rawPercent < 1) {
    chanceText = 'Under 1 in 100 chance of getting the money back in five years';
    displayChance = 1;
  } else {
    chanceText = `${displayChance} in 100 chance of getting the money back in five years`;
  }

  // Construct 24 histogram bins across the range [p1, p99] to ignore ultra-wild outliers
  const p1 = cashOutcomes[Math.floor(simCount * 0.01)];
  const p99 = cashOutcomes[Math.floor(simCount * 0.99)];
  const minVal = Math.min(p1, 0);
  const maxVal = Math.max(p99, 0);
  const numBins = 24;
  const binWidth = (maxVal - minVal) / numBins || 1;

  const bins: { min: number; max: number; count: number; isPositive: boolean }[] = [];
  for (let b = 0; b < numBins; b++) {
    const bMin = minVal + b * binWidth;
    const bMax = bMin + binWidth;
    const mid = (bMin + bMax) / 2;
    bins.push({
      min: bMin,
      max: bMax,
      count: 0,
      isPositive: mid >= 0,
    });
  }

  for (let i = 0; i < simCount; i++) {
    const v = cashOutcomes[i];
    if (v < minVal) {
      bins[0].count++;
    } else if (v >= maxVal) {
      bins[numBins - 1].count++;
    } else {
      const idx = Math.min(numBins - 1, Math.floor((v - minVal) / binWidth));
      bins[idx].count++;
    }
  }

  return {
    count: simCount,
    positiveChance: displayChance,
    positiveChanceText: chanceText,
    fundedShare: (fundedCount / simCount) * 100,
    p10,
    median,
    p90,
    histogramBins: bins,
  };
}
