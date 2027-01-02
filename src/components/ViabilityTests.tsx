import React from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult, ViabilityTest } from '../types.ts';
import { formatRM } from '../utils/format.ts';
import { CheckCircle2, XCircle } from 'lucide-react';

interface ViabilityTestsProps {
  inputs: Inputs;
  result: SimulationResult;
}

export const ViabilityTests: React.FC<ViabilityTestsProps> = ({
  inputs,
  result,
}) => {
  const keptPerVisit = result.keptPerVisit;
  const m12 = result.months.find((m) => m.m === 12);
  const m12Earnings = m12 ? m12.ftEarnings : 0;

  const test1Passed = keptPerVisit > 0;
  const test2Passed = result.patientValue >= 3 * inputs.patientCost || inputs.patientCost === 0;
  const test3Passed = result.breakEvenMonth !== null && result.breakEvenMonth <= 36;
  const test4Passed = result.fundingNeeded <= inputs.funding;
  const test5Passed = result.npv >= 0;
  const nursePayPass = result.kinds.nurse.providerKeeps >= inputs.minNursePay;
  const docPayPass = inputs.doctorSharePct <= 0 || result.kinds.doctor.providerKeeps >= inputs.minDoctorPay;
  const test6Passed = nursePayPass && docPayPass;
  const test7Passed = inputs.ftSalaried || m12Earnings >= inputs.ftIncome;
  const test8Passed = result.lostPct <= 5;

  const tests: ViabilityTest[] = [
    {
      id: 'test-1',
      title: 'Each visit makes money',
      passed: test1Passed,
      actualText: `${formatRM(keptPerVisit)} kept per visit`,
      targetText: 'Threshold: > RM0',
      explanation: 'Platform keeps positive net margin per visit after partner commission, travel, and salaried provider payroll.',
    },
    {
      id: 'test-2',
      title: 'A patient is worth at least 3 times the cost per conversion',
      passed: test2Passed,
      actualText: `${formatRM(result.patientValue)} value vs ${formatRM(3 * inputs.patientCost)} (3× ${formatRM(inputs.patientCost)})`,
      targetText: 'Value ≥ 3× cost per conversion',
      explanation: 'Patient cumulative lifetime margin comfortably covers the cost to find each patient (ad spend and referrals).',
    },
    {
      id: 'test-3',
      title: 'Monthly profit holds by month 36, after year 3 cost increase',
      passed: test3Passed,
      actualText: `First profit: ${result.firstProfitMonth ? `Month ${result.firstProfitMonth}` : 'Never'} · Break-even: ${result.breakEvenMonth ? `Month ${result.breakEvenMonth}` : 'Never'}`,
      targetText: 'Target: Month 36 or sooner',
      explanation: 'Platform achieves monthly profitability and maintains sustained profit after office opening and team expansion in year 3.',
    },
    {
      id: 'test-4',
      title: 'The money committed covers the deepest point',
      passed: test4Passed,
      actualText: `${formatRM(result.fundingNeeded)} peak deficit vs ${formatRM(inputs.funding)} committed`,
      targetText: 'Committed funds ≥ required peak cash',
      explanation: 'Committed capital allocation covers the deepest cumulative cash deficit during bootstrap and expansion.',
    },
    {
      id: 'test-5',
      title: 'Beats the required yearly return',
      passed: test5Passed,
      actualText: `${formatRM(result.npv)} value created above the ${inputs.requiredReturnPct}% yearly return`,
      targetText: 'Net Present Value ≥ RM0',
      explanation: 'The discounted 5-year future cash flows clear UNICSMED’s required annual return rate of capital (15%).',
    },
    {
      id: 'test-6',
      title: 'Pay per visit is high enough',
      passed: test6Passed,
      actualText: `Nurse: ${formatRM(result.kinds.nurse.providerKeeps)} vs ${formatRM(inputs.minNursePay)} min${
        inputs.doctorSharePct > 0 ? ` · Doctor: ${formatRM(result.kinds.doctor.providerKeeps)} vs ${formatRM(inputs.minDoctorPay)} min` : ''
      }`,
      targetText: 'Provider take-home ≥ minimum acceptable pay',
      explanation: 'Net earnings per visit remain competitive with private clinics and hospitals to retain providers.',
    },
    {
      id: 'test-7',
      title: 'Full-timers can earn a living by month 12',
      passed: test7Passed,
      actualText: inputs.ftSalaried
        ? `Salaried at ${formatRM(inputs.ftIncome)}/month (Passes automatically)`
        : `${formatRM(m12Earnings)}/mo in Month 12 vs target ${formatRM(inputs.ftIncome)}/mo`,
      targetText: inputs.ftSalaried ? 'Fixed salary model' : `M12 earnings ≥ ${formatRM(inputs.ftIncome)}/mo`,
      explanation: 'Full-timers generate sufficient visit volume by month 12 to match or exceed their baseline income target.',
    },
    {
      id: 'test-8',
      title: 'Enough providers for the patients',
      passed: test8Passed,
      actualText: `${result.lostPct.toFixed(1)}% of visits lost to provider shortage`,
      targetText: 'Lost visits ≤ 5.0%',
      explanation: 'Sufficient full-time and part-time nurses and doctors available to deliver required care without turning away demand.',
    },
  ];

  const passCount = tests.filter((t) => t.passed).length;

  return (
    <section id="tests" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Eight Viability Tests
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Objective operational and financial tests UNICSMED must satisfy before proceeding to platform launch.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className={passCount === 8 ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-slate-700 dark:text-slate-300'}>
              {passCount} of 8 Tests Passing
            </span>
            <div className="w-24 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${passCount === 8 ? 'bg-[#3F72AF] dark:bg-[#7FA8D9]' : passCount >= 6 ? 'bg-amber-500' : 'bg-[#FF6F59]'}`}
                style={{ width: `${(passCount / 8) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* 8 Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {tests.map((test, index) => {
            return (
              <div
                key={test.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <span className="text-[13px] font-semibold text-slate-400 dark:text-slate-500">
                      Test 0{index + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[13px] font-bold ${
                        test.passed
                          ? 'bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#DBE2EF] border border-[#3F72AF]/40 dark:border-[#3F72AF]/60'
                          : 'bg-rose-50 dark:bg-rose-950/80 text-[#B3341F] dark:text-[#FF8B78] border border-[#B3341F]/30 dark:border-[#FF8B78]/40'
                      }`}
                    >
                      {test.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#3F72AF] dark:text-[#7FA8D9]" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#B3341F] dark:text-[#FF8B78]" />
                      )}
                      <span>{test.passed ? 'PASS' : 'FAIL'}</span>
                    </span>
                  </div>

                  <h3 className="font-heading font-semibold text-slate-900 dark:text-slate-100 text-base leading-snug">
                    {test.title}
                  </h3>

                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                    {test.explanation}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 font-mono text-[13px] space-y-1">
                  <div className="flex justify-between items-baseline gap-2">
                    <span className="text-slate-400 font-sans shrink-0">Outcome:</span>
                    <span className={`font-semibold text-right ${test.passed ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}`}>
                      {test.actualText}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline text-[13px] text-slate-400 dark:text-slate-500 font-sans gap-2">
                    <span className="shrink-0">Target rule:</span>
                    <span className="text-right">{test.targetText}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
