import { Inputs, simulate } from '../engine.ts';
import { ProfitDriverItem } from '../types.ts';
import { formatRM } from './format.ts';

type DriverDef = {
  key: keyof Inputs;
  label: string;
  direction: 'higher' | 'lower';
  min: number;
  max: number;
};

const DRIVER_DEFINITIONS: DriverDef[] = [
  { key: 'feeScale', label: 'Average visit fee', direction: 'higher', min: 0.3, max: 3.0 },
  { key: 'adminChargePct', label: 'Admin charge on visit fees', direction: 'higher', min: 5, max: 60 },
  { key: 'visitsPerPatient', label: 'Visits per patient', direction: 'higher', min: 1, max: 60 },
  { key: 'startPatients', label: 'New patients in month 1', direction: 'higher', min: 1, max: 200 },
  { key: 'growthPct', label: 'Monthly patient growth', direction: 'higher', min: 0, max: 30 },
  { key: 'maxPatients', label: 'Max new patients per month', direction: 'higher', min: 10, max: 1500 },
  { key: 'visitsPerNurse', label: 'Visits per nurse per month', direction: 'higher', min: 5, max: 150 },
  { key: 'nursesJoining', label: 'Nurses joining per month', direction: 'higher', min: 0, max: 50 },
  { key: 'productMarginPct', label: 'Product margin on dressings', direction: 'higher', min: 0, max: 60 },
  { key: 'marketingPerPatient', label: 'Marketing cost per new patient', direction: 'lower', min: 0, max: 1000 },
  { key: 'team', label: 'Core team per month', direction: 'lower', min: 0, max: 150000 },
  { key: 'build', label: 'Build and integration cost', direction: 'lower', min: 0, max: 1500000 },
  { key: 'supportPer1000', label: 'Support staff per 1k visits', direction: 'lower', min: 0, max: 20000 },
];

export function calculateProfitDrivers(base: Inputs): ProfitDriverItem[] {
  const currentSim = simulate(base);
  const currentCash = currentSim.fiveYearCash;
  const isCurrentlyPositive = currentCash >= 0;

  const items = DRIVER_DEFINITIONS.map((def) => {
    const curVal = base[def.key] as number;
    let betterVal: number;
    if (def.direction === 'higher') {
      betterVal = curVal * 1.1;
    } else {
      betterVal = curVal * 0.9;
    }

    const testInputs = { ...base, [def.key]: betterVal };
    const betterSim = simulate(testInputs);
    const deltaCash = betterSim.fiveYearCash - currentCash;

    // Special check for nurse supply drivers
    const isNurseDriver = def.key === 'visitsPerNurse' || def.key === 'nursesJoining';
    let zeroThresholdNote = '';

    if (isNurseDriver && Math.abs(deltaCash) < 5000) {
      zeroThresholdNote = 'Enough nurses at this volume';
    } else {
      // Find value where fiveYearCash reaches zero
      const targetLimit = isCurrentlyPositive
        ? def.direction === 'higher' ? def.min : def.max
        : def.direction === 'higher' ? def.max : def.min;

      const steps = 80;
      let prevVal = curVal;
      let prevCash = currentCash;
      let bracketA: number | null = null;
      let bracketB: number | null = null;

      for (let s = 1; s <= steps; s++) {
        const v = curVal + (targetLimit - curVal) * (s / steps);
        const simStep = simulate({ ...base, [def.key]: v });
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
        for (let iter = 0; iter < 30; iter++) {
          const mid = (low + high) / 2;
          const simMid = simulate({ ...base, [def.key]: mid });
          if ((simulate({ ...base, [def.key]: low }).fiveYearCash >= 0) === (simMid.fiveYearCash >= 0)) {
            low = mid;
          } else {
            high = mid;
          }
        }
        const zeroVal = (low + high) / 2;

        let formattedVal: string;
        if (def.key === 'feeScale') {
          const u = simulate({ ...base, feeScale: zeroVal }).unit;
          formattedVal = `RM${Math.round(u.avgFee)}`;
        } else if (def.key.endsWith('Pct')) {
          formattedVal = `${zeroVal.toFixed(1)}%`;
        } else if (['team', 'build', 'marketingPerPatient', 'supportPer1000'].includes(def.key)) {
          formattedVal = formatRM(zeroVal);
        } else {
          formattedVal = `${Math.round(zeroVal)}`;
        }

        if (!isCurrentlyPositive) {
          if (def.direction === 'higher') {
            zeroThresholdNote = `Raise to ${formattedVal}`;
          } else {
            zeroThresholdNote = `Cut to ${formattedVal}`;
          }
        } else {
          if (def.direction === 'higher') {
            zeroThresholdNote = `Keep above ${formattedVal}`;
          } else {
            zeroThresholdNote = `Keep below ${formattedVal}`;
          }
        }
      } else {
        if (!isCurrentlyPositive) {
          zeroThresholdNote = 'Cannot fix it alone';
        } else {
          zeroThresholdNote = 'Not critical by itself';
        }
      }
    }

    let formattedCurrent: string;
    if (def.key === 'feeScale') {
      formattedCurrent = `RM${Math.round(currentSim.unit.avgFee)}`;
    } else if (def.key.endsWith('Pct')) {
      formattedCurrent = `${curVal}%`;
    } else if (['team', 'build', 'marketingPerPatient', 'supportPer1000'].includes(def.key)) {
      formattedCurrent = formatRM(curVal);
    } else {
      formattedCurrent = `${curVal}`;
    }

    return {
      key: def.key,
      label: def.label,
      direction: def.direction,
      currentValue: curVal,
      formattedCurrent,
      deltaCash,
      formattedDelta: `+${formatRM(deltaCash, { compact: true })}`,
      zeroThresholdNote,
      isTopThree: false,
    };
  });

  // Sort from largest to smallest
  items.sort((a, b) => b.deltaCash - a.deltaCash);

  // Mark top three
  items.forEach((item, idx) => {
    item.isTopThree = idx < 3;
  });

  return items;
}
