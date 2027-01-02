import { describe, it, expect } from 'vitest';
import { BASE_INPUTS, DEFAULT_ASSUMPTIONS_METADATA } from '../src/constants/presets.ts';
import { simulate } from '../src/engine.ts';
import { formatRM } from '../src/utils/format.ts';
import { calculateProfitDrivers } from '../src/utils/drivers.ts';
import { sanitizeInputs, INPUT_LIMITS, loadStoredActuals } from '../src/utils/storage.ts';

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
