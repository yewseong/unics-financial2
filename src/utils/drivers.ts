import { Inputs, simulate } from '../engine.ts';
import { ProfitDriverItem } from '../types.ts';
import { formatRM } from './format.ts';

type DriverDef = {
  id: string;
  label: string;
  direction: 'higher' | 'lower';
  min: number;
  max: number;
  compositeType?: 'patientBudgetAllYears' | 'nurseBudgetAllYears' | 'partnerCommissionAllTiers' | 'teamY3toY5';
  key?: keyof Inputs;
};

const DRIVER_DEFINITIONS: DriverDef[] = [
  // Higher is better
  { id: 'feeScale', key: 'feeScale', label: 'Average visit fee', direction: 'higher', min: 0.3, max: 3.0 },
  { id: 'adminChargePct', key: 'adminChargePct', label: 'Admin charge on visit fees', direction: 'higher', min: 5, max: 60 },
  { id: 'visitsPerPatient', key: 'visitsPerPatient', label: 'Visits per patient', direction: 'higher', min: 1, max: 60 },
  { id: 'freePatients', key: 'freePatients', label: 'Unpaid new patients in month 1', direction: 'higher', min: 0, max: 200 },
  { id: 'freeGrowthPct', key: 'freeGrowthPct', label: 'Monthly growth in unpaid patients', direction: 'higher', min: 0, max: 30 },
  { id: 'maxPatients', key: 'maxPatients', label: 'Max new patients per month', direction: 'higher', min: 10, max: 1500 },
  { id: 'nursesPerPartner', key: 'nursesPerPartner', label: 'Nurses each partner brings per month', direction: 'higher', min: 0, max: 5 },
  { id: 'productMarginPct', key: 'productMarginPct', label: 'Product margin on dressings', direction: 'higher', min: 0, max: 60 },
  { id: 'patientBudgetAllYears', label: 'Patient marketing budget, all years', direction: 'higher', min: 0.1, max: 5.0, compositeType: 'patientBudgetAllYears' },
  { id: 'nurseBudgetAllYears', label: 'Nurse recruitment budget, all years', direction: 'higher', min: 0.1, max: 5.0, compositeType: 'nurseBudgetAllYears' },

  // Lower is better
  { id: 'patientCost', key: 'patientCost', label: 'Cost per conversion, one new patient', direction: 'lower', min: 5, max: 2000 },
  { id: 'nurseCost', key: 'nurseCost', label: 'Cost per conversion, one new nurse', direction: 'lower', min: 5, max: 5000 },
  { id: 'officeHoursPct', key: 'officeHoursPct', label: 'Visits wanted in office hours', direction: 'lower', min: 0, max: 100 },
  { id: 'build', key: 'build', label: 'Build and integration cost', direction: 'lower', min: 0, max: 1500000 },
  { id: 'penTest', key: 'penTest', label: 'Penetration test per year', direction: 'lower', min: 0, max: 150000 },
  { id: 'partnerCommissionAllTiers', label: 'Partner commission, all tiers', direction: 'lower', min: 0.1, max: 5.0, compositeType: 'partnerCommissionAllTiers' },
  { id: 'teamY3toY5', label: 'Core team pay, years 3 to 5', direction: 'lower', min: 0.1, max: 5.0, compositeType: 'teamY3toY5' },
];

function applyDriverFactor(base: Inputs, def: DriverDef, factor: number): Inputs {
  if (def.compositeType === 'patientBudgetAllYears') {
    return {
      ...base,
      patientBudgetY1: Math.round(base.patientBudgetY1 * factor),
      patientBudgetY2: Math.round(base.patientBudgetY2 * factor),
      patientBudgetY3: Math.round(base.patientBudgetY3 * factor),
      patientBudgetY4: Math.round(base.patientBudgetY4 * factor),
      patientBudgetY5: Math.round(base.patientBudgetY5 * factor),
    };
  }
  if (def.compositeType === 'nurseBudgetAllYears') {
    return {
      ...base,
      nurseBudgetEarly: Math.round(base.nurseBudgetEarly * factor),
      nurseBudgetLater: Math.round(base.nurseBudgetLater * factor),
    };
  }
  if (def.compositeType === 'partnerCommissionAllTiers') {
    return {
      ...base,
      tier1Pct: Math.round(base.tier1Pct * factor * 10) / 10,
      tier2Pct: Math.round(base.tier2Pct * factor * 10) / 10,
      tier3Pct: Math.round(base.tier3Pct * factor * 10) / 10,
    };
  }
  if (def.compositeType === 'teamY3toY5') {
    return {
      ...base,
      teamY3: Math.round(base.teamY3 * factor),
      teamY4: Math.round(base.teamY4 * factor),
      teamY5: Math.round(base.teamY5 * factor),
    };
  }

  const k = def.key!;
  const cur = base[k] as number;
  return { ...base, [k]: cur * factor };
}

export function calculateProfitDrivers(base: Inputs): ProfitDriverItem[] {
  const currentSim = simulate(base);
  const currentCash = currentSim.fiveYearCash;
  const isCurrentlyPositive = currentCash >= 0;

  const items: ProfitDriverItem[] = DRIVER_DEFINITIONS.map((def) => {
    // 10% improvement test
    const factor = def.direction === 'higher' ? 1.1 : 0.9;
    const testInputs = applyDriverFactor(base, def, factor);
    const testSim = simulate(testInputs);
    const deltaCash = testSim.fiveYearCash - currentCash;

    let zeroThresholdNote = '';
    // Find zero threshold if crossing is possible
    if (def.compositeType) {
      const targetFactor = isCurrentlyPositive ? 3.0 : 0.1;
      const steps = 40;
      let prevFactor = 1.0;
      let prevCash = currentCash;
      let bracketA: number | null = null;
      let bracketB: number | null = null;

      for (let s = 1; s <= steps; s++) {
        const f = 1.0 + (targetFactor - 1.0) * (s / steps);
        const simStep = simulate(applyDriverFactor(base, def, f));
        const stepCash = simStep.fiveYearCash;

        if ((prevCash >= 0 && stepCash <= 0) || (prevCash <= 0 && stepCash >= 0)) {
          bracketA = prevFactor;
          bracketB = f;
          break;
        }
        prevFactor = f;
        prevCash = stepCash;
      }

      if (bracketA !== null && bracketB !== null) {
        let low = bracketA;
        let high = bracketB;
        for (let iter = 0; iter < 20; iter++) {
          const mid = (low + high) / 2;
          const simMid = simulate(applyDriverFactor(base, def, mid));
          if ((simulate(applyDriverFactor(base, def, low)).fiveYearCash >= 0) === (simMid.fiveYearCash >= 0)) {
            low = mid;
          } else {
            high = mid;
          }
        }
        const zeroFactor = (low + high) / 2;
        const pctDiff = Math.round((zeroFactor - 1) * 100);
        if (pctDiff > 0) {
          zeroThresholdNote = isCurrentlyPositive ? `Safe up to +${pctDiff}%` : `Needs +${pctDiff}%`;
        } else {
          zeroThresholdNote = isCurrentlyPositive ? `Safe down to ${pctDiff}%` : `Cut by ${Math.abs(pctDiff)}%`;
        }
      } else {
        zeroThresholdNote = isCurrentlyPositive ? 'Not critical by itself' : 'Cannot fix it alone';
      }
    } else {
      const curVal = base[def.key!] as number;
      const targetLimit = isCurrentlyPositive
        ? def.direction === 'higher' ? def.min : def.max
        : def.direction === 'higher' ? def.max : def.min;

      const steps = 50;
      let prevVal = curVal;
      let prevCash = currentCash;
      let bracketA: number | null = null;
      let bracketB: number | null = null;

      for (let s = 1; s <= steps; s++) {
        const v = curVal + (targetLimit - curVal) * (s / steps);
        const simStep = simulate({ ...base, [def.key!]: v });
        const stepCash = simStep.fiveYearCash;

        if ((prevCash >= 0 && stepCash <= 0) || (prevCash <= 0 && stepCash >= 0)) {
          bracketA = prevVal;
          bracketB = v;
          break;
        }
        prevVal = v;
        prevCash = stepCash;
      }

      if (bracketA !== null && bracketB !== null) {
        let low = bracketA;
        let high = bracketB;
        for (let iter = 0; iter < 25; iter++) {
          const mid = (low + high) / 2;
          const simMid = simulate({ ...base, [def.key!]: mid });
          if ((simulate({ ...base, [def.key!]: low }).fiveYearCash >= 0) === (simMid.fiveYearCash >= 0)) {
            low = mid;
          } else {
            high = mid;
          }
        }
        const zeroVal = (low + high) / 2;

        let formattedVal: string;
        if (def.key === 'feeScale') {
          const u = simulate({ ...base, feeScale: zeroVal }).unit;
          formattedVal = `RM${Math.round(u.fee)}`;
        } else if (def.key === 'nursesPerPartner') {
          const roundedVal = def.direction === 'higher' ? Math.ceil(zeroVal * 100) / 100 : Math.floor(zeroVal * 100) / 100;
          formattedVal = roundedVal.toFixed(2);
        } else if (def.key?.endsWith('Pct')) {
          const roundedVal = def.direction === 'higher' ? Math.ceil(zeroVal * 10) / 10 : Math.floor(zeroVal * 10) / 10;
          formattedVal = `${roundedVal.toFixed(1)}%`;
        } else if (['visitsPerPatient', 'freePatients', 'maxPatients'].includes(def.key!)) {
          const roundedVal = def.direction === 'higher' ? Math.ceil(zeroVal * 10) / 10 : Math.floor(zeroVal * 10) / 10;
          formattedVal = `${roundedVal.toFixed(1)}`;
        } else if (['build', 'penTest', 'patientCost', 'nurseCost'].includes(def.key!)) {
          formattedVal = formatRM(Math.round(zeroVal));
        } else {
          formattedVal = `${Math.round(zeroVal)}`;
        }

        if (!isCurrentlyPositive) {
          zeroThresholdNote = def.direction === 'higher' ? `Raise to ${formattedVal}` : `Cut to ${formattedVal}`;
        } else {
          zeroThresholdNote = def.direction === 'higher' ? `Keep above ${formattedVal}` : `Keep below ${formattedVal}`;
        }
      } else {
        zeroThresholdNote = isCurrentlyPositive ? 'Not critical by itself' : 'Cannot fix it alone';
      }
    }

    let formattedCurrent: string;
    let curVal = 0;
    if (def.compositeType === 'patientBudgetAllYears') {
      formattedCurrent = `${formatRM(base.patientBudgetY1)}/mo (Y1)`;
      curVal = base.patientBudgetY1;
    } else if (def.compositeType === 'nurseBudgetAllYears') {
      formattedCurrent = `${formatRM(base.nurseBudgetEarly)}/mo (Y1-2)`;
      curVal = base.nurseBudgetEarly;
    } else if (def.compositeType === 'partnerCommissionAllTiers') {
      formattedCurrent = `${base.tier1Pct}% / ${base.tier2Pct}% / ${base.tier3Pct}%`;
      curVal = base.tier1Pct;
    } else if (def.compositeType === 'teamY3toY5') {
      formattedCurrent = `${formatRM(base.teamY3)}/mo (Y3)`;
      curVal = base.teamY3;
    } else {
      curVal = base[def.key!] as number;
      if (def.key === 'feeScale') {
        formattedCurrent = `RM${Math.round(currentSim.unit.fee)}`;
      } else if (def.key === 'nursesPerPartner') {
        formattedCurrent = curVal.toFixed(2);
      } else if (def.key?.endsWith('Pct')) {
        formattedCurrent = `${curVal}%`;
      } else if (['build', 'penTest', 'patientCost', 'nurseCost'].includes(def.key!)) {
        formattedCurrent = formatRM(curVal);
      } else {
        formattedCurrent = `${curVal}`;
      }
    }

    const formattedDelta =
      deltaCash >= 0
        ? `+${formatRM(deltaCash, { compact: true })}`
        : `${formatRM(deltaCash, { compact: true })}`;

    return {
      key: def.id,
      label: def.label,
      direction: def.direction,
      currentValue: curVal,
      formattedCurrent,
      deltaCash,
      formattedDelta,
      zeroThresholdNote,
      isTopThree: false,
    };
  });

  // Sort from largest positive impact to smallest (or negative)
  items.sort((a, b) => b.deltaCash - a.deltaCash);

  // Mark top three positive drivers
  let topCount = 0;
  items.forEach((item) => {
    if (item.deltaCash > 0 && topCount < 3) {
      item.isTopThree = true;
      topCount++;
    }
  });

  return items;
}
