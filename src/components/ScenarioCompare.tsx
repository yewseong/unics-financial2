import React, { useState } from 'react';
import { Inputs, simulate } from '../engine.ts';
import { SavedScenario, ScenarioPreset } from '../types.ts';
import { PRESET_SCENARIOS } from '../constants/presets.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { GitCompare, BookmarkPlus, Trash2, ArrowUpRight } from 'lucide-react';

interface ScenarioCompareProps {
  currentInputs: Inputs;
  savedScenarios: SavedScenario[];
  onSaveScenario: (name: string) => void;
  onDeleteScenario: (id: string) => void;
  onLoadScenario: (inputs: Inputs) => void;
}

export const ScenarioCompare: React.FC<ScenarioCompareProps> = ({
  currentInputs,
  savedScenarios,
  onSaveScenario,
  onDeleteScenario,
  onLoadScenario,
}) => {
  const [newScenarioName, setNewScenarioName] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScenarioName.trim()) return;
    onSaveScenario(newScenarioName.trim());
    setNewScenarioName('');
  };

  const currentSim = simulate(currentInputs);

  const scenarioColumns = [
    {
      id: 'current',
      name: 'Current Settings',
      badge: 'Active Now',
      isCurrent: true,
      isCustom: false,
      inputs: currentInputs,
      sim: currentSim,
    },
    ...PRESET_SCENARIOS.map((p) => ({
      id: p.id,
      name: p.name,
      badge: 'Preset',
      isCurrent: false,
      isCustom: false,
      inputs: p.inputs,
      sim: simulate(p.inputs),
    })),
    ...savedScenarios.map((s) => ({
      id: s.id,
      name: s.name,
      badge: 'Saved',
      isCurrent: false,
      isCustom: true,
      inputs: s.inputs,
      sim: simulate(s.inputs),
    })),
  ];

  return (
    <section id="scenarios" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        {/* Title and Save Form */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Compare Scenarios
              </h2>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Benchmark current operating assumptions against presets and custom saved management scenarios.
            </p>
          </div>

          {/* Save Current Scenario Box */}
          <form onSubmit={handleSave} className="flex items-center gap-2 self-start lg:self-auto">
            <input
              type="text"
              placeholder="e.g. Higher doctor volume"
              value={newScenarioName}
              onChange={(e) => setNewScenarioName(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-[#3F72AF] outline-none min-h-[44px] min-w-[220px]"
            />
            <button
              type="submit"
              disabled={!newScenarioName.trim()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap min-h-[44px]"
            >
              <BookmarkPlus className="w-4 h-4" />
              <span>Save Scenario</span>
            </button>
          </form>
        </div>

        {/* Comparison Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-sans border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
                  <th scope="col" className="py-3 px-4 min-w-[180px]">Key Performance Indicator</th>
                  {scenarioColumns.map((sc) => (
                    <th
                      key={sc.id}
                      scope="col"
                      className={`py-3 px-4 text-right whitespace-nowrap min-w-[170px] ${
                        sc.isCurrent ? 'bg-[#DBE2EF]/60 dark:bg-[#112D4E]/60 text-[#112D4E] dark:text-[#DBE2EF]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-end gap-1.5 font-bold">
                        <span>{sc.name}</span>
                        {sc.isCurrent && (
                          <span className="text-[10px] bg-[#112D4E] text-[#F9F7F7] dark:bg-[#3F72AF] dark:text-white px-1.5 py-0.5 rounded font-sans font-medium">
                            Live
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-end gap-2 mt-1">
                        {!sc.isCurrent && (
                          <button
                            onClick={() => onLoadScenario(sc.inputs)}
                            className="text-[11px] text-[#3F72AF] dark:text-[#7FA8D9] hover:underline font-normal flex items-center gap-0.5"
                          >
                            <span>Load</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                        {sc.isCustom && (
                          <button
                            onClick={() => onDeleteScenario(sc.id)}
                            className="text-[11px] text-rose-500 hover:text-rose-700 p-0.5"
                            title="Delete saved scenario"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums text-xs sm:text-sm">
                {/* Row: Overall Viability Status */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                    Viability verdict
                  </td>
                  {scenarioColumns.map((sc) => {
                    const isNpvPositive = sc.sim.npv >= 0;
                    const kept = sc.sim.unit.contribution - sc.sim.payrollPerVisit;
                    const m12 = sc.sim.months.find((m) => m.m === 12);
                    const m12Earnings = m12 ? m12.ftEarnings : 0;

                    const allPass =
                      kept > 0 &&
                      (sc.sim.patientValue >= 3 * sc.inputs.marketingPerPatient || sc.inputs.marketingPerPatient === 0) &&
                      sc.sim.breakEvenMonth !== null && sc.sim.breakEvenMonth <= 36 &&
                      sc.sim.fundingNeeded <= sc.inputs.funding &&
                      sc.sim.npv >= 0 &&
                      sc.sim.kinds.nurse.providerKeeps >= sc.inputs.minNursePay &&
                      (sc.inputs.doctorSharePct <= 0 || sc.sim.kinds.doctor.providerKeeps >= sc.inputs.minDoctorPay) &&
                      (sc.inputs.ftSalaried || m12Earnings >= sc.inputs.ftIncome);

                    let verdict = 'Not viable as set';
                    let badgeClass = 'text-[#B3341F] dark:text-[#FF8B78]';
                    if (isNpvPositive && allPass) {
                      verdict = 'Viable';
                      badgeClass = sc.isCurrent ? 'text-[#112D4E] dark:text-[#DBE2EF] font-bold' : 'text-[#3F72AF] dark:text-[#7FA8D9] font-bold';
                    } else if (isNpvPositive) {
                      verdict = 'Viable with fixes';
                      badgeClass = 'text-amber-600 dark:text-amber-400 font-semibold';
                    }

                    return (
                      <td key={sc.id} className={`py-3 px-4 text-right font-sans font-medium ${badgeClass} ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}>
                        {verdict}
                      </td>
                    );
                  })}
                </tr>

                {/* Row: Kept per visit */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans text-slate-700 dark:text-slate-300">
                    Kept per visit
                  </td>
                  {scenarioColumns.map((sc) => (
                    <td key={sc.id} className={`py-3 px-4 text-right font-semibold text-slate-900 dark:text-slate-100 ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}>
                      {formatRM(sc.sim.unit.contribution - sc.sim.payrollPerVisit)}
                    </td>
                  ))}
                </tr>

                {/* Row: Break-even visits per month in Year 3 */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans text-slate-700 dark:text-slate-300">
                    Visits/mo to break even (Y3)
                  </td>
                  {scenarioColumns.map((sc) => (
                    <td key={sc.id} className={`py-3 px-4 text-right ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}>
                      {sc.sim.breakEvenVisits[2] !== null ? formatNumber(Math.round(sc.sim.breakEvenVisits[2])) : 'Never'}
                    </td>
                  ))}
                </tr>

                {/* Row: Monthly Break-even Month */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans text-slate-700 dark:text-slate-300">
                    Sustained break-even
                  </td>
                  {scenarioColumns.map((sc) => (
                    <td key={sc.id} className={`py-3 px-4 text-right ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}>
                      {sc.sim.breakEvenMonth !== null ? `Month ${sc.sim.breakEvenMonth}` : 'Never'}
                    </td>
                  ))}
                </tr>

                {/* Row: Payback Month */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans text-slate-700 dark:text-slate-300">
                    Capital payback month
                  </td>
                  {scenarioColumns.map((sc) => (
                    <td key={sc.id} className={`py-3 px-4 text-right ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}>
                      {sc.sim.paybackMonth !== null ? `Month ${sc.sim.paybackMonth}` : 'Never'}
                    </td>
                  ))}
                </tr>

                {/* Row: Funding Needed */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans text-slate-700 dark:text-slate-300">
                    Deepest funding needed
                  </td>
                  {scenarioColumns.map((sc) => (
                    <td key={sc.id} className={`py-3 px-4 text-right ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}>
                      {formatRM(sc.sim.fundingNeeded, { compact: true })}
                    </td>
                  ))}
                </tr>

                {/* Row: Five-Year Cash */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 font-bold">
                  <td className="py-3 px-4 font-sans text-slate-900 dark:text-slate-100">
                    5-year net cash
                  </td>
                  {scenarioColumns.map((sc) => {
                    const isPos = sc.sim.fiveYearCash >= 0;
                    return (
                      <td
                        key={sc.id}
                        className={`py-3 px-4 text-right ${
                          isPos
                            ? sc.isCurrent ? 'text-[#112D4E] dark:text-[#DBE2EF]' : 'text-[#3F72AF] dark:text-[#7FA8D9]'
                            : 'text-[#B3341F] dark:text-[#FF8B78]'
                        } ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}
                      >
                        {formatRM(sc.sim.fiveYearCash, { compact: true })}
                      </td>
                    );
                  })}
                </tr>

                {/* Row: Discounted 5-Year Return */}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-sans text-slate-700 dark:text-slate-300">
                    Discounted 5-yr return
                  </td>
                  {scenarioColumns.map((sc) => {
                    const isPos = sc.sim.npv >= 0;
                    return (
                      <td
                        key={sc.id}
                        className={`py-3 px-4 text-right font-medium ${
                          isPos
                            ? sc.isCurrent ? 'text-[#112D4E] dark:text-[#DBE2EF]' : 'text-[#3F72AF] dark:text-[#7FA8D9]'
                            : 'text-[#B3341F] dark:text-[#FF8B78]'
                        } ${sc.isCurrent ? 'bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30' : ''}`}
                      >
                        {formatRM(sc.sim.npv, { compact: true })}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
