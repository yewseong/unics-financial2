import React from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult, ViabilityTest } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { CheckCircle2, XCircle } from 'lucide-react';

interface ViabilityTestsProps {
  inputs: Inputs;
  result: SimulationResult;
}

export const ViabilityTests: React.FC<ViabilityTestsProps> = ({
  inputs,
  result,
}) => {
  const tests: ViabilityTest[] = [
    {
      id: 'test-1',
      title: 'Each visit makes money',
      passed: result.unit.contribution > 0,
      actualText: `${formatRM(result.unit.contribution)} kept per visit`,
      targetText: 'Threshold: > RM0',
      explanation: 'Platform earns positive contribution margin on each completed patient visit after direct expenses.',
    },
    {
      id: 'test-2',
      title: 'A patient is worth at least 3 times the cost to win them',
      passed: result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0,
      actualText: inputs.marketingPerPatient === 0
        ? `${formatRM(result.patientValue)} per patient (No acquisition cost)`
        : `${formatRM(result.patientValue)} value vs ${formatRM(3 * inputs.marketingPerPatient)} (3× ${formatRM(inputs.marketingPerPatient)} marketing)`,
      targetText: inputs.marketingPerPatient === 0 ? 'Cost is RM0' : 'Value ≥ 3× marketing cost',
      explanation: 'Patient cumulative lifetime margin comfortably covers patient acquisition advertising and referral costs.',
    },
    {
      id: 'test-3',
      title: 'Monthly break-even within 24 months of launch',
      passed: result.breakEvenMonth !== null && result.breakEvenMonth <= 24,
      actualText: result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth} of operations` : 'Never reaches monthly profit',
      targetText: 'Target: Month 24 or sooner',
      explanation: 'Platform achieves monthly operating profitability within the first two operating years.',
    },
    {
      id: 'test-4',
      title: 'The money committed covers the deepest point',
      passed: result.fundingNeeded <= inputs.funding,
      actualText: `${formatRM(result.fundingNeeded)} deepest deficit vs ${formatRM(inputs.funding)} committed`,
      targetText: 'Committed funds ≥ required peak cash',
      explanation: 'Committed investment pool covers the cumulative startup losses and working capital dip.',
    },
    {
      id: 'test-5',
      title: 'Beats the required yearly return',
      passed: result.npv >= 0,
      actualText: `${formatRM(result.npv)} value created above the ${inputs.requiredReturnPct}% yearly return`,
      targetText: 'Discounted return ≥ RM0',
      explanation: 'The discounted 5-year future cash flows clear UNICSMED’s required hurdle rate of capital.',
    },
    {
      id: 'test-6',
      title: 'Nurses earn enough to stay',
      passed: result.unit.nurseKeeps >= inputs.minNursePay,
      actualText: `${formatRM(result.unit.nurseKeeps)} nurse take-home vs ${formatRM(inputs.minNursePay)} required minimum`,
      targetText: 'Nurse take-home ≥ minimum wage expectation',
      explanation: 'Net nurse earnings per visit remain competitive with private hospital hourly rates to retain freelancers.',
    },
  ];

  const passCount = tests.filter((t) => t.passed).length;

  return (
    <section id="tests" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Six Viability Tests
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Objective operational and financial hurdles UNICSMED must satisfy before proceeding to platform launch.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className={passCount === 6 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}>
              {passCount} of 6 Tests Passing
            </span>
            <div className="w-24 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${passCount === 6 ? 'bg-emerald-600 dark:bg-emerald-400' : passCount >= 4 ? 'bg-amber-500' : 'bg-[#FF6F59]'}`}
                style={{ width: `${(passCount / 6) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* 6 Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tests.map((test, index) => {
            return (
              <div
                key={test.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                      Test 0{index + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold ${
                        test.passed
                          ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                      }`}
                    >
                      {test.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      <span>{test.passed ? 'PASS' : 'FAIL'}</span>
                    </span>
                  </div>

                  <h3 className="font-heading font-semibold text-slate-900 dark:text-slate-100 text-base leading-snug">
                    {test.title}
                  </h3>

                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                    {test.explanation}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 font-mono text-xs space-y-1">
                  <div className="flex justify-between items-baseline">
                    <span className="text-slate-400 font-sans">Outcome:</span>
                    <span className={`font-semibold text-right ${test.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#FF6F59]'}`}>
                      {test.actualText}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline text-[11px] text-slate-400 dark:text-slate-500 font-sans">
                    <span>Target rule:</span>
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
