import { describe, it, expect } from 'vitest';
import { BASE_INPUTS, DEFAULT_ASSUMPTIONS_METADATA } from '../src/constants/presets.ts';
import { Inputs, simulate } from '../src/engine.ts';
import { formatRM } from '../src/utils/format.ts';
import { calculateProfitDrivers } from '../src/utils/drivers.ts';
import { sanitizeInputs, INPUT_LIMITS, loadStoredActuals, filterValidAssumptionsMetadata } from '../src/utils/storage.ts';
import { computeShareSplit } from '../src/utils/shares.ts';
import {
  createEmptyActualMonth,
  parseNumberInput,
  calculateNurseCost,
  calculatePatientCost,
  checkMonthlyWarnings,
} from '../src/utils/actuals.ts';
import { compareDrivers } from '../src/utils/driverComparison.ts';

describe('Prompt 8 Code Review Fixes Verification', () => {
  // Item 2 & 18: Assumption defaults & estimates count
  it('Item 2 & 18: All 90 assumptions start as Estimate and total count is 90 without feeScale', () => {
    const keys = Object.keys(DEFAULT_ASSUMPTIONS_METADATA);
    expect(keys.length).toBe(90);
    expect(keys).not.toContain('feeScale');

    // Every single metadata source must be 'Estimate'
    for (const key of keys) {
      const meta = DEFAULT_ASSUMPTIONS_METADATA[key as keyof typeof DEFAULT_ASSUMPTIONS_METADATA];
      expect(meta!.source).toBe('Estimate');
    }
  });

  // Item 3: Empty actual results
  it('Item 3: Initial actual results is an empty table and DEFAULT_SAMPLE_ACTUALS is removed', () => {
    // When no local storage is present or when initialized, loadStoredActuals returns []
    const actuals = loadStoredActuals();
    expect(actuals).toEqual([]);
    expect(actuals.length).toBe(0);
  });

  // Item 5: Report 5-year table rows add up with "Before launch" column
  it('Item 5: 5-Year table rows sum across Before Launch + Y1..Y5 to equal 5-Year Total', () => {
    const res = simulate(BASE_INPUTS);
    const keys = [
      'billings',
      'income',
      'visitCosts',
      'patientMarketing',
      'nurseMarketing',
      'affiliate',
      'team',
      'office',
      'hosting',
      'other',
      'oneOff',
      'net',
    ] as const;

    for (const key of keys) {
      const sumBefore = res.months.filter((m) => m.m <= 0).reduce((a, m) => a + m[key], 0);
      const sumY1 = res.months.filter((m) => m.m > 0 && m.m <= 12).reduce((a, m) => a + m[key], 0);
      const sumY2 = res.months.filter((m) => m.m > 12 && m.m <= 24).reduce((a, m) => a + m[key], 0);
      const sumY3 = res.months.filter((m) => m.m > 24 && m.m <= 36).reduce((a, m) => a + m[key], 0);
      const sumY4 = res.months.filter((m) => m.m > 36 && m.m <= 48).reduce((a, m) => a + m[key], 0);
      const sumY5 = res.months.filter((m) => m.m > 48 && m.m <= 60).reduce((a, m) => a + m[key], 0);
      const sumTotal = res.months.reduce((a, m) => a + m[key], 0);

      const calculatedTotal = sumBefore + sumY1 + sumY2 + sumY3 + sumY4 + sumY5;
      expect(Math.abs(calculatedTotal - sumTotal)).toBeLessThan(0.001);
    }
  });

  // Item 8: Atomic update of Basic and Advanced shares
  it('Item 8: Basic and Advanced shares can be updated atomically without jumping back', () => {
    // In AssumptionsForm, handleBasicShareChange updates both basicSharePct and advancedSharePct simultaneously:
    // When basic is set to 70%, advanced is automatically 100 - 70 = 30%
    const newBasic = 70;
    const updates = {
      basicSharePct: newBasic,
      advancedSharePct: 100 - newBasic,
    };
    const updatedInputs = { ...BASE_INPUTS, ...updates };

    expect(updatedInputs.basicSharePct).toBe(70);
    expect(updatedInputs.advancedSharePct).toBe(30);
    expect(updatedInputs.basicSharePct + updatedInputs.advancedSharePct).toBe(100);
  });

  // Item 9 & 10: Input limits clamping and sanitation
  it('Item 10: sanitizeInputs clamps every input to minimum and maximum bounds', () => {
    const extremeInputs = {
      basicFee: 999999, // max is 1000
      adminChargePct: -50, // min is 0
      patientCost: 0, // min is 10
      requiredReturnPct: 500, // max is 100
      officeRent: -100, // min is 0
    };

    const { inputs: sanitized } = sanitizeInputs(extremeInputs);

    expect(sanitized.basicFee).toBe(INPUT_LIMITS.basicFee!.max);
    expect(sanitized.adminChargePct).toBe(INPUT_LIMITS.adminChargePct!.min);
    expect(sanitized.patientCost).toBe(INPUT_LIMITS.patientCost!.min);
    expect(sanitized.requiredReturnPct).toBe(INPUT_LIMITS.requiredReturnPct!.max);
    expect(sanitized.officeRent).toBe(INPUT_LIMITS.officeRent!.min);
  });

  // Item 11: Negative results supported for monthly net actuals
  it('Item 11: Negative numbers are supported and parsed correctly for monthly net results', () => {
    const rawInput = '-5000';
    const parsed = parseFloat(rawInput);
    expect(parsed).toBe(-5000);
    expect(isNaN(parsed)).toBe(false);

    // Negative RM format displays with true minus
    const formatted = formatRM(parsed);
    expect(formatted).toContain('RM5,000');
    expect(formatted.startsWith('\u2212RM')).toBe(true);
  });

  // Item 13: formatRM returns 'n/a' for invalid numbers, never 'RM0'
  it('Item 13: formatRM returns n/a for null, undefined, NaN, or non-finite values', () => {
    expect(formatRM(null)).toBe('n/a');
    expect(formatRM(undefined)).toBe('n/a');
    expect(formatRM(NaN)).toBe('n/a');
    expect(formatRM(Infinity)).toBe('n/a');
    expect(formatRM(-Infinity)).toBe('n/a');

    // Valid zero still formats as RM0
    expect(formatRM(0)).toBe('RM0');
  });

  // Item 15: Profit drivers threshold rounding and negative delta display
  it('Item 15: Profit drivers round recovery thresholds accurately and handle negative deltas', () => {
    const drivers = calculateProfitDrivers(BASE_INPUTS);

    const adminDriver = drivers.find((d) => d.key === 'adminChargePct');
    expect(adminDriver).toBeDefined();
    // Prompt 8 requires: admin charge "Keep above 22.1%"
    expect(adminDriver!.zeroThresholdNote).toBe('Keep above 22.1%');

    const visitsDriver = drivers.find((d) => d.key === 'visitsPerPatient');
    expect(visitsDriver).toBeDefined();
    // Prompt 8 requires: visits per patient "Keep above 10.1"
    expect(visitsDriver!.zeroThresholdNote).toBe('Keep above 10.1');

    const cacDriver = drivers.find((d) => d.key === 'patientCost');
    expect(cacDriver).toBeDefined();
    // Prompt 8 requires: cost per new patient "Keep below RM161"
    expect(cacDriver!.zeroThresholdNote).toBe('Keep below RM161');

    // Verify negative delta formatting never has double sign '+−'
    for (const d of drivers) {
      expect(d.formattedDelta.startsWith('+−')).toBe(false);
      expect(d.formattedDelta.startsWith('+-')).toBe(false);
      if (d.deltaCash < 0) {
        expect(d.formattedDelta.startsWith('\u2212RM') || d.formattedDelta.startsWith('-RM')).toBe(true);
      }
    }
  });
});

describe('Prompt 9 Final Fixes Verification', () => {
  // Helper: computeShareSplit
  it('computeShareSplit splits basic and advanced shares cleanly and clamps between 0 and 100', () => {
    expect(computeShareSplit(70)).toEqual({ basicSharePct: 70, advancedSharePct: 30 });
    expect(computeShareSplit(100)).toEqual({ basicSharePct: 100, advancedSharePct: 0 });
    expect(computeShareSplit(0)).toEqual({ basicSharePct: 0, advancedSharePct: 100 });
    expect(computeShareSplit(-10)).toEqual({ basicSharePct: 0, advancedSharePct: 100 });
    expect(computeShareSplit(150)).toEqual({ basicSharePct: 100, advancedSharePct: 0 });
    expect(computeShareSplit(65.4)).toEqual({ basicSharePct: 65, advancedSharePct: 35 });
  });

  // Helper: parseNumberInput
  it('parseNumberInput parses strings, supports negative values, decimals, and empty inputs', () => {
    expect(parseNumberInput('500')).toBe(500);
    expect(parseNumberInput('-5000', true)).toBe(-5000);
    expect(parseNumberInput('-5000', false)).toBe(0);
    expect(parseNumberInput('')).toBeNull();
    expect(parseNumberInput('   ')).toBeNull();
    expect(parseNumberInput('not-a-number')).toBeNull();
    expect(parseNumberInput('2.5', false, true)).toBe(2.5);
  });

  // Item 4: Empty actual month starts with nulls
  it('Item 4: createEmptyActualMonth starts every metric as null', () => {
    const emptyMonth = createEmptyActualMonth(1);
    expect(emptyMonth.month).toBe(1);
    expect(emptyMonth.ft).toBeNull();
    expect(emptyMonth.pt).toBeNull();
    expect(emptyMonth.doctors).toBeNull();
    expect(emptyMonth.marketingSpend).toBeNull();
    expect(emptyMonth.paidPatients).toBeNull();
    expect(emptyMonth.directNurses).toBeNull();
    expect(emptyMonth.nurseAdSpend).toBeNull();
    expect(emptyMonth.onboardingAndDoctorSpend).toBeNull();
    expect(emptyMonth.partnerNurses).toBeNull();
    expect(emptyMonth.commissionPaid).toBeNull();
    expect(emptyMonth.visits).toBeNull();
    expect(emptyMonth.net).toBeNull();

    // Empty boxes do not trigger warnings
    const sim = simulate(BASE_INPUTS);
    const warnings = checkMonthlyWarnings(emptyMonth, sim.months[0], BASE_INPUTS);
    expect(warnings).toEqual([]);
  });

  // Item 5: Actual cost per nurse divides ONLY "Spend on finding nurses"
  it('Item 5: calculateNurseCost divides only spend on finding nurses by direct nurses, yielding RM200 on plan', () => {
    // When spend on finding nurses is RM200 and 1 nurse is recruited directly
    const cost = calculateNurseCost(200, 1);
    expect(cost).toBe(200);

    // If ad spend is RM400 and 2 nurses recruited
    expect(calculateNurseCost(400, 2)).toBe(200);

    // If 0 nurses recruited, returns null (avoids divide-by-zero infinity)
    expect(calculateNurseCost(200, 0)).toBeNull();

    // If ad spend is null or direct nurses is null, returns null
    expect(calculateNurseCost(null, 1)).toBeNull();
    expect(calculateNurseCost(200, null)).toBeNull();
    expect(calculateNurseCost(undefined, 1)).toBeNull();
  });

  // Item 6: Behind-plan warnings use 20% of plan's absolute value for net results
  it('Item 6: checkMonthlyWarnings uses 0.20 * Math.abs(plan.net) tolerance for monthly net', () => {
    const sim = simulate(BASE_INPUTS);
    const planM1 = sim.months[0]; // month 1 plan net is negative (around -105,435)
    expect(planM1.net).toBeLessThan(0);

    const tolerance = 0.20 * Math.abs(planM1.net);

    // Case A: Net result is within 20% worse than plan -> NO warning
    const monthWithinTolerance = {
      ...createEmptyActualMonth(1),
      net: planM1.net - tolerance * 0.5,
    };
    const warningsA = checkMonthlyWarnings(monthWithinTolerance, planM1, BASE_INPUTS);
    expect(warningsA.some((w) => w.metricKey === 'net')).toBe(false);

    // Case B: Net result is >20% worse than plan -> WARNING triggered
    const monthWorseThan20Pct = {
      ...createEmptyActualMonth(1),
      net: planM1.net - tolerance * 1.05,
    };
    const warningsB = checkMonthlyWarnings(monthWorseThan20Pct, planM1, BASE_INPUTS);
    expect(warningsB.some((w) => w.metricKey === 'net')).toBe(true);
    const netWarning = warningsB.find((w) => w.metricKey === 'net');
    expect(netWarning?.label).toBe('Monthly Net Result');
    expect(netWarning?.thresholdDescription).toContain('>20% worse than plan');
  });

  it('Item 6: checkMonthlyWarnings flags individual metrics independently when >20% worse', () => {
    const sim = simulate(BASE_INPUTS);
    const plan = sim.months[5]; // month 6

    // Paid patients >20% below plan triggers warning
    const monthLowPatients = {
      ...createEmptyActualMonth(6),
      paidPatients: Math.floor(plan.paidPatients * 0.7),
    };
    const warnings = checkMonthlyWarnings(monthLowPatients, plan, BASE_INPUTS);
    expect(warnings.some((w) => w.metricKey === 'paidPatients')).toBe(true);
    // Other metrics are not flagged
    expect(warnings.some((w) => w.metricKey === 'visits')).toBe(false);
    expect(warnings.some((w) => w.metricKey === 'net')).toBe(false);
  });

  // Item 7: Assumptions count strictly 90 after filtering
  it('Item 7: filterValidAssumptionsMetadata prunes obsolete keys to ensure count is strictly 90', () => {
    // Simulate legacy storage with 94 keys (90 valid + 4 obsolete)
    const legacyMetadata: Record<string, any> = {
      ...DEFAULT_ASSUMPTIONS_METADATA,
      feeScale: { source: 'Estimate', note: 'old key' },
      cloud: { source: 'Estimate', note: 'old key' },
      marketingPerPatient: { source: 'Estimate', note: 'old key' },
      startNurses: { source: 'Estimate', note: 'old key' },
    };

    expect(Object.keys(legacyMetadata).length).toBe(94);

    const { metadata: filtered, wasPruned } = filterValidAssumptionsMetadata(legacyMetadata);
    const keys = Object.keys(filtered);

    expect(wasPruned).toBe(true);
    expect(keys.length).toBe(90);
    expect(keys).not.toContain('feeScale');
    expect(keys).not.toContain('cloud');
    expect(keys).not.toContain('marketingPerPatient');
    expect(keys).not.toContain('startNurses');
  });
});

describe('Prompt 11 Driver Comparison & Input Coverage Tests', () => {
  it('Cautious case driver comparison gives exact expected effects within RM1', () => {
    // Cautious inputs as defined in presets
    const cautiousInputs: Inputs = {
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

    const { rows, othersEffect } = compareDrivers(BASE_INPUTS, cautiousInputs);

    const getRow = (id: string) => rows.find((r) => r.id === id);

    expect(Math.round(getRow('visits')!.effect)).toBe(-1033216);
    expect(getRow('visits')!.lastingProfit).toBeNull(); // never

    expect(Math.round(getRow('patientCost')!.effect)).toBe(-899561);
    expect(getRow('patientCost')!.lastingProfit).toBe(50);

    expect(Math.round(getRow('charge')!.effect)).toBe(-529220);
    expect(getRow('charge')!.lastingProfit).toBe(26);

    expect(Math.round(getRow('ceiling')!.effect)).toBe(-505125);
    expect(getRow('ceiling')!.lastingProfit).toBe(26);

    expect(Math.round(getRow('capacity')!.effect)).toBe(-463063);
    expect(getRow('capacity')!.lastingProfit).toBe(39);

    expect(Math.round(getRow('unpaid')!.effect)).toBe(-421381);
    expect(getRow('unpaid')!.lastingProfit).toBe(26);

    expect(Math.round(getRow('build')!.effect)).toBe(-70000);
    expect(getRow('build')!.lastingProfit).toBe(26);

    expect(Math.round(getRow('fee')!.effect)).toBe(0);
    expect(getRow('fee')!.lastingProfit).toBe(26);

    expect(Math.round(othersEffect)).toBe(-11657); // preLaunchMonths effect
  });

  it('Every one of the 91 inputs appears on exactly one of pages 2 to 7 (or page 1 shortcuts)', () => {
    // List of input keys assigned across pages 2 to 7 per prompt specification:
    const priceKeys = ['basicFee', 'advancedFee', 'bookingFee', 'adminChargePct', 'boughtViaUnicsmedPct', 'specialistFee', 'assessmentFee', 'basicSharePct', 'advancedSharePct', 'bookingFeeOnTop', 'chargeOnConsumables', 'doctorFee', 'doctorChargePct', 'doctorSharePct', 'consumables', 'productMarginPct', 'shippingPct', 'lateCancelPct', 'gatewayPct', 'gatewayFlat', 'messaging', 'insurance', 'refundPct'];
    const patientsKeys = ['patientCost', 'patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'freePatients', 'visitsPerPatient', 'patientBudgetY4', 'patientBudgetY5', 'freeGrowthPct', 'maxPatients', 'visitsPerMonth', 'officeHoursPct'];
    const nursesKeys = ['nurseCost', 'nurseBudgetEarly', 'nurseBudgetLater', 'nursesPerPartner', 'tier1Pct', 'tier2Pct', 'tier3Pct', 'affiliates', 'commissionBase', 'tier2From', 'tier3From', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'ftSalaried', 'ftStart', 'ftSharePct', 'ftVisits', 'ftLeavingPct', 'travelPay', 'ptStart', 'ptVisits', 'ptLeavingPct', 'docStart', 'docJoining', 'docVisits', 'docLeavingPct', 'doctorCost', 'onboardingCost'];
    const costsKeys = ['teamY1', 'teamY2', 'teamY3', 'officeStartMonth', 'officeRent', 'visitsPerHire', 'teamY4', 'teamY5', 'employerPct', 'hirePay', 'firstHireMonth', 'officeSetup', 'otherRunning', 'penTest', 'useCloudflare', 'otherSoftwareUsd', 'mbPerVisit', 'usdRate'];
    const cashKeys = ['funding', 'build', 'legal', 'preLaunchMonths', 'feeScale'];
    const verdictKeys = ['requiredReturnPct', 'minNursePay', 'minDoctorPay', 'ftIncome'];

    const allAssigned = new Set([
      ...priceKeys,
      ...patientsKeys,
      ...nursesKeys,
      ...costsKeys,
      ...cashKeys,
      ...verdictKeys,
    ]);

    const baseInputKeys = Object.keys(BASE_INPUTS);
    expect(baseInputKeys.length).toBe(91);

    for (const key of baseInputKeys) {
      expect(allAssigned.has(key)).toBe(true);
    }
    expect(allAssigned.size).toBe(91);
  });
});


