import { Inputs, simulate } from '../engine.ts';
import { ProfitDriverItem } from '../types.ts';
import { formatRM } from './format.ts';

type DriverDef = {
  id: string;
  label: string;
  direction: 'higher' | 'lower';
  min: number;
  max: number;
  isSpecialComposite?: boolean;
  key?: keyof Inputs;
};

const DRIVER_DEFINITIONS: DriverDef[] = [
  // Higher is better
  { id: 'feeScale', key: 'feeScale', label: 'Average visit fee', direction: 'higher', min: 0.3, max: 3.0 },
  { id: 'adminChargePct', key: 'adminChargePct', label: 'Admin charge on visit fees', direction: 'higher', min: 5, max: 60 },
  { id: 'visitsPerPatient', key: 'visitsPerPatient', label: 'Visits per patient', direction: 'higher', min: 1, max: 60 },
  { id: 'startPatients', key: 'startPatients', label: 'New patients in month 1', direction: 'higher', min: 1, max: 200 },
  { id: 'growthPct', key: 'growthPct', label: 'Monthly patient growth', direction: 'higher', min: 0, max: 30 },
  { id: 'maxPatients', key: 'maxPatients', label: 'Max new patients per month', direction: 'higher', min: 10, max: 1500 },
  { id: 'visitsPerHire', key: 'visitsPerHire', label: 'Visits before each new hire', direction: 'higher', min: 50, max: 2000 },
  { id: 'ftJoining', key: 'ftJoining', label: 'Full-time providers joining per month', direction: 'higher', min: 0, max: 10 },
  { id: 'ptJoining', key: 'ptJoining', label: 'Part-time nurses joining per month', direction: 'higher', min: 0, max: 50 },
  { id: 'productMarginPct', key: 'productMarginPct', label: 'Product margin on dressings', direction: 'higher', min: 0, max: 60 },

  // Lower is better
  { id: 'marketingPerPatient', key: 'marketingPerPatient', label: 'Marketing cost per new patient', direction: 'lower', min: 0, max: 1000 },
  { id: 'officeHoursPct', key: 'officeHoursPct', label: 'Share of visits in office hours', direction: 'lower', min: 0, max: 100 },
  { id: 'build', key: 'build', label: 'Build and integration cost', direction: 'lower', min: 0, max: 1500000 },
  { id: 'penTest', key: 'penTest', label: 'Security test before launch', direction: 'lower', min: 0, max: 200000 },
  { id: 'officeRent', key: 'officeRent', label: 'Office rent and running costs per month', direction: 'lower', min: 0, max: 60000 },
  { id: 'teamY3toY5', label: 'Core team pay, years 3 to 5', direction: 'lower', min: 0.1, max: 5.0, isSpecialComposite: true },
];

function applyDriverChange(base: Inputs, def: DriverDef, factorOrVal: number, isDirectVal: boolean): Inputs {
  if (def.isSpecialComposite) {
    const factor = isDirectVal ? factorOrVal : factorOrVal;
    return {
      ...base,
      teamY3: Math.round(base.teamY3 * factor),
      teamY4: Math.round(base.teamY4 * factor),
      teamY5: Math.round(base.teamY5 * factor),
    };
  }

  const k = def.key!;
  const cur = base[k] as number;
  const nextVal = isDirectVal ? factorOrVal : cur * factorOrVal;
  return { ...base, [k]: nextVal };
}

export function calculateProfitDrivers(base: Inputs): ProfitDriverItem[] {
  const currentSim = simulate(base);
  const currentCash = currentSim.fiveYearCash;
  const isCurrentlyPositive = currentCash >= 0;

  const items = DRIVER_DEFINITIONS.map((def) => {
    // 10% improvement test
    let testInputs: Inputs;
    if (def.isSpecialComposite) {
      testInputs = applyDriverChange(base, def, def.direction === 'higher' ? 1.1 : 0.9, false);
    } else {
      const curVal = base[def.key!] as number;
      const betterVal = def.direction === 'higher' ? curVal * 1.1 : curVal * 0.9;
      testInputs = { ...base, [def.key!]: betterVal };
    }

    const betterSim = simulate(testInputs);
    const deltaCash = betterSim.fiveYearCash - currentCash;

    // Check for provider capacity bottleneck
    const isSupplyDriver = def.id === 'ftJoining' || def.id === 'ptJoining';
    let zeroThresholdNote = '';

    if (isSupplyDriver && Math.abs(deltaCash) < 2000) {
      zeroThresholdNote = 'Enough providers at this volume';
    } else {
      // Find zero threshold using bisection
      if (def.isSpecialComposite) {
        // Find multiplier factor for teamY3-5
        const targetFactor = isCurrentlyPositive ? 4.0 : 0.05;
        const steps = 60;
        let prevFactor = 1.0;
        let prevCash = currentCash;
        let bracketA: number | null = null;
        let bracketB: number | null = null;

        for (let s = 1; s <= steps; s++) {
          const f = 1.0 + (targetFactor - 1.0) * (s / steps);
          const simStep = simulate(applyDriverChange(base, def, f, true));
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
          for (let iter = 0; iter < 25; iter++) {
            const mid = (low + high) / 2;
            const simMid = simulate(applyDriverChange(base, def, mid, true));
            if ((simulate(applyDriverChange(base, def, low, true)).fiveYearCash >= 0) === (simMid.fiveYearCash >= 0)) {
              low = mid;
            } else {
              high = mid;
            }
          }
          const zeroFactor = (low + high) / 2;
          const zeroAvgY3 = Math.round(base.teamY3 * zeroFactor);
          const formattedVal = `${formatRM(zeroAvgY3)}/mo in Y3`;

          if (!isCurrentlyPositive) {
            zeroThresholdNote = `Cut to ${formattedVal}`;
          } else {
            zeroThresholdNote = `Keep below ${formattedVal}`;
          }
        } else {
          zeroThresholdNote = isCurrentlyPositive ? 'Not critical by itself' : 'Cannot fix it alone';
        }
      } else {
        const curVal = base[def.key!] as number;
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
          for (let iter = 0; iter < 30; iter++) {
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
          } else if (def.key?.endsWith('Pct')) {
            formattedVal = `${zeroVal.toFixed(1)}%`;
          } else if (['build', 'penTest', 'officeRent', 'marketingPerPatient'].includes(def.key!)) {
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
          zeroThresholdNote = isCurrentlyPositive ? 'Not critical by itself' : 'Cannot fix it alone';
        }
      }
    }

    let formattedCurrent: string;
    let curVal = 0;
    if (def.isSpecialComposite) {
      formattedCurrent = `${formatRM(base.teamY3)}/mo (Y3)`;
      curVal = base.teamY3;
    } else {
      curVal = base[def.key!] as number;
      if (def.key === 'feeScale') {
        formattedCurrent = `RM${Math.round(currentSim.unit.fee)}`;
      } else if (def.key?.endsWith('Pct')) {
        formattedCurrent = `${curVal}%`;
      } else if (['build', 'penTest', 'officeRent', 'marketingPerPatient'].includes(def.key!)) {
        formattedCurrent = formatRM(curVal);
      } else {
        formattedCurrent = `${curVal}`;
      }
    }

    return {
      key: def.id as keyof Inputs,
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

  // Sort from largest impact to smallest
  items.sort((a, b) => b.deltaCash - a.deltaCash);

  // Mark top three
  items.forEach((item, idx) => {
    item.isTopThree = idx < 3;
  });

  return items;
}
