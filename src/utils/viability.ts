import { Inputs } from '../engine.ts';
import { SimulationResult } from '../types.ts';

export type ViabilityCheckItem = {
  id: string;
  title: string;
  passed: boolean;
};

export function checkViabilityTests(inputs: Inputs, result: SimulationResult) {
  const keptPerVisit = result.keptPerVisit;
  const m12 = result.months.find((m) => m.m === 12);
  const m12Earnings = m12 ? m12.ftEarnings : 0;

  const test1 = keptPerVisit > 0;
  const test2 = result.patientValue >= 3 * inputs.patientCost || inputs.patientCost === 0;
  const test3 = result.breakEvenMonth !== null && result.breakEvenMonth <= 36;
  const test4 = result.fundingNeeded <= inputs.funding;
  const test5 = result.npv >= 0;
  const nursePayPass = result.kinds.nurse.providerKeeps >= inputs.minNursePay;
  const docPayPass = inputs.doctorSharePct <= 0 || result.kinds.doctor.providerKeeps >= inputs.minDoctorPay;
  const test6 = nursePayPass && docPayPass;
  const test7 = inputs.ftSalaried || m12Earnings >= inputs.ftIncome;
  const test8 = result.lostPct <= 5;

  const allTests = [
    { id: 'test-1', title: 'Each visit makes money', passed: test1 },
    { id: 'test-2', title: 'A patient is worth at least 3 times cost per conversion', passed: test2 },
    { id: 'test-3', title: 'Monthly profit holds by month 36', passed: test3 },
    { id: 'test-4', title: 'The money committed covers the deepest point', passed: test4 },
    { id: 'test-5', title: 'Beats the required yearly return', passed: test5 },
    { id: 'test-6', title: 'Pay per visit is high enough', passed: test6 },
    { id: 'test-7', title: 'Full-timers can earn a living by month 12', passed: test7 },
    { id: 'test-8', title: 'Enough providers for the patients', passed: test8 },
  ];

  const passCount = allTests.filter((t) => t.passed).length;
  const allPassed = passCount === 8;

  let verdict: 'Viable' | 'Viable with fixes' | 'Not viable as set';
  if (result.npv < 0) {
    verdict = 'Not viable as set';
  } else if (allPassed) {
    verdict = 'Viable';
  } else {
    verdict = 'Viable with fixes';
  }

  return {
    allTests,
    passCount,
    allPassed,
    verdict,
  };
}
