import React from 'react';
import type { Inputs, RiskResult } from '../types.ts';
import { simulate } from '../engine.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { checkViabilityTests } from '../utils/viability.ts';
import { ViabilityTests } from '../components/ViabilityTests.tsx';
import { RiskSimulation } from '../components/RiskSimulation.tsx';
import { RegulatoryNotes } from '../components/RegulatoryNotes.tsx';
import type { PageId } from '../constants/pageInputs.ts';

interface VerdictPageProps {
  inputs: Inputs;
  riskData: RiskResult | null;
  uncertaintyId: string;
  setUncertaintyId: (id: string) => void;
  onOpenMobileVariables: () => void;
}

export const VerdictPage: React.FC<VerdictPageProps> = ({
  inputs,
  riskData,
  uncertaintyId,
  setUncertaintyId,
  onOpenMobileVariables,
}) => {
  const result = simulate(inputs);
  const scenarioTests = checkViabilityTests(inputs, result);
  const passedCount = scenarioTests.passCount;
  const isViable = scenarioTests.allPassed;

  const headline = isViable
    ? `Viable as set: All ${passedCount} of 8 tests pass`
    : `Not viable as set: ${passedCount} of 8 tests pass`;

  const paybackStr = result.paybackMonth !== null ? `Month ${result.paybackMonth}` : 'Not within 5 years';
  const chanceMoneyBack = riskData ? `${riskData.positiveChance}%` : 'Calculating...';

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-slate-800 dark:text-slate-100">
      <div className="flex items-center justify-between lg:hidden bg-[#DBE2EF] dark:bg-slate-800 p-3 rounded-lg">
        <span className="text-sm font-bold">Parameters panel</span>
        <button
          onClick={onOpenMobileVariables}
          className="px-3 py-1 bg-[#3F72AF] text-white rounded text-xs font-semibold"
        >
          Change parameters
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <h2 className={`text-xl sm:text-2xl font-bold tracking-tight mb-2 ${isViable ? 'text-emerald-600' : 'text-[#B3341F]'}`}>
          {headline}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Viability audit tests, Monte Carlo return probability, and regulatory compliance.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Scenario verdict</div>
          <div className={`text-xl font-bold mt-1 font-mono ${isViable ? 'text-emerald-600' : 'text-[#B3341F]'}`}>
            {isViable ? 'Viable' : 'Not Viable'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Payback: {paybackStr}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Chance of getting money back</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {chanceMoneyBack}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Monte Carlo simulations (2,000 runs)</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Tests passed</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {passedCount} of 8
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: 8 of 8</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-6">
        <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Viability audit tests</h3>
        <ViabilityTests inputs={inputs} result={result} />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-6">
        <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Risk simulation & return probability</h3>
        <RiskSimulation
          riskData={riskData}
          uncertaintyId={uncertaintyId}
          onChangeUncertainty={setUncertaintyId}
        />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-6">
        <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Regulatory & legal compliance</h3>
        <RegulatoryNotes />
      </div>
    </div>
  );
};
