import React, { useState } from 'react';
import { SimulationResult, ActualMonthData } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { DEFAULT_SAMPLE_ACTUALS } from '../utils/storage.ts';
import { Activity, Plus, Trash2, AlertTriangle, CheckCircle, RotateCcw } from 'lucide-react';

interface ActualResultsTrackerProps {
  result: SimulationResult;
  actuals: ActualMonthData[];
  onUpdateActuals: (actuals: ActualMonthData[]) => void;
}

export const ActualResultsTracker: React.FC<ActualResultsTrackerProps> = ({
  result,
  actuals,
  onUpdateActuals,
}) => {
  const [selectedMonthToAdd, setSelectedMonthToAdd] = useState<number>(
    actuals.length > 0 ? Math.max(...actuals.map((a) => a.month)) + 1 : 1
  );

  const handleAddMonth = () => {
    if (actuals.some((a) => a.month === selectedMonthToAdd)) return;
    const planRow = result.months.find((m) => m.m === selectedMonthToAdd);
    const newEntry: ActualMonthData = {
      month: selectedMonthToAdd,
      newPatients: planRow ? Math.round(planRow.newPatients) : 15,
      visits: planRow ? Math.round(planRow.visits) : 15,
      nurses: planRow ? Math.round(planRow.nurses) : 15,
      net: planRow ? Math.round(planRow.net) : -20000,
    };
    const updated = [...actuals, newEntry].sort((a, b) => a.month - b.month);
    onUpdateActuals(updated);
    setSelectedMonthToAdd(selectedMonthToAdd + 1);
  };

  const handleUpdateField = (
    month: number,
    field: keyof Omit<ActualMonthData, 'month'>,
    val: number
  ) => {
    const updated = actuals.map((item) => {
      if (item.month === month) {
        return { ...item, [field]: val };
      }
      return item;
    });
    onUpdateActuals(updated);
  };

  const handleDeleteMonth = (month: number) => {
    const updated = actuals.filter((a) => a.month !== month);
    onUpdateActuals(updated);
  };

  const handleLoadSampleActuals = () => {
    onUpdateActuals(DEFAULT_SAMPLE_ACTUALS);
  };

  const handleClearActuals = () => {
    onUpdateActuals([]);
  };

  // Check 20% behind rule
  const checkIsBehind = (actual: number, plan: number, isCurrency: boolean = false) => {
    if (plan === 0 && actual === 0) return { isBehind: false, pctDiff: 0 };
    if (!isCurrency) {
      if (plan <= 0) return { isBehind: false, pctDiff: 0 };
      const pctDiff = ((actual - plan) / plan) * 100;
      return {
        isBehind: pctDiff < -20,
        pctDiff,
      };
    } else {
      // Currency monthly net
      if (plan >= 0) {
        if (actual < plan * 0.8) {
          const pctDiff = plan > 0 ? ((actual - plan) / plan) * 100 : -100;
          return { isBehind: true, pctDiff };
        }
      } else {
        // Plan was a deficit, e.g. -20,000. If actual is -25,000 (deeper deficit by > 20%), flag!
        if (actual < plan * 1.2) {
          const pctDiff = ((actual - plan) / Math.abs(plan)) * 100;
          return { isBehind: true, pctDiff };
        }
      }
      const pctDiff = plan !== 0 ? ((actual - plan) / Math.abs(plan)) * 100 : 0;
      return { isBehind: false, pctDiff };
    }
  };

  // Compile comparisons
  const comparisons = actuals.map((actual) => {
    const plan = result.months.find((m) => m.m === actual.month) || {
      newPatients: 0,
      visits: 0,
      nurses: 0,
      net: 0,
    };

    const patCheck = checkIsBehind(actual.newPatients, plan.newPatients);
    const visCheck = checkIsBehind(actual.visits, plan.visits);
    const nurCheck = checkIsBehind(actual.nurses, plan.nurses);
    const netCheck = checkIsBehind(actual.net, plan.net, true);

    const hasAnyLag = patCheck.isBehind || visCheck.isBehind || nurCheck.isBehind || netCheck.isBehind;

    return {
      actual,
      plan,
      patCheck,
      visCheck,
      nurCheck,
      netCheck,
      hasAnyLag,
    };
  });

  const totalFlags = comparisons.filter((c) => c.hasAnyLag).length;

  return (
    <section id="actuals" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Actual Results vs Plan Tracker
              </h2>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              Track live operational numbers against the financial simulation model. Metrics falling more than 20% behind projections are flagged in coral.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleLoadSampleActuals}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#00463C] dark:text-[#E6F5C8] border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors min-h-[38px]"
            >
              Load Sample Pilot Actuals
            </button>
            {actuals.length > 0 && (
              <button
                onClick={handleClearActuals}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 transition-colors min-h-[38px]"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Status Callout if any metrics behind */}
        {actuals.length > 0 && (
          <div className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs ${
            totalFlags > 0
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300'
          }`}>
            <div className="flex items-center gap-2 font-medium">
              {totalFlags > 0 ? <AlertTriangle className="w-4 h-4 shrink-0 text-[#FF6F59]" /> : <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />}
              <span>
                {totalFlags > 0
                  ? `${totalFlags} month(s) contain metrics falling more than 20% behind the simulation baseline.`
                  : 'All recorded actual operating metrics are tracking within or above the planned 20% tolerance corridor.'}
              </span>
            </div>
            <span className="font-mono font-bold text-xs">
              {actuals.length} Month{actuals.length > 1 ? 's' : ''} Recorded
            </span>
          </div>
        )}

        {/* Data Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-sans border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
                  <th scope="col" className="py-3 px-4 min-w-[90px]">Month</th>
                  <th scope="col" className="py-3 px-4 min-w-[170px]">New Patients (Actual / Plan)</th>
                  <th scope="col" className="py-3 px-4 min-w-[170px]">Visits (Actual / Plan)</th>
                  <th scope="col" className="py-3 px-4 min-w-[170px]">Nurses (Actual / Plan)</th>
                  <th scope="col" className="py-3 px-4 min-w-[200px]">Monthly Net (Actual / Plan)</th>
                  <th scope="col" className="py-3 px-4 text-center min-w-[100px]">20% Tolerance Flag</th>
                  <th scope="col" className="py-3 px-4 text-right w-12">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums text-xs sm:text-sm">
                {comparisons.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 text-xs font-sans">
                      No actual results entered yet. Click &quot;Add Operating Month&quot; below or load sample pilot actuals.
                    </td>
                  </tr>
                ) : (
                  comparisons.map((c) => {
                    const month = c.actual.month;
                    return (
                      <tr key={month} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        {/* Month Label */}
                        <td className="py-3 px-4 font-sans font-bold text-slate-900 dark:text-slate-100">
                          Month {month}
                        </td>

                        {/* New Patients */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              value={c.actual.newPatients}
                              onChange={(e) => handleUpdateField(month, 'newPatients', Math.max(0, parseInt(e.target.value) || 0))}
                              className={`w-18 px-2 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.patCheck.isBehind ? 'border-rose-400 text-rose-600 dark:text-rose-400 bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[11px] text-slate-400 font-sans">
                              / {formatNumber(Math.round(c.plan.newPatients))}
                            </span>
                          </div>
                          {c.patCheck.isBehind && (
                            <div className="text-[10px] text-[#FF6F59] font-sans font-semibold mt-0.5">
                              {Math.abs(Math.round(c.patCheck.pctDiff))}% behind
                            </div>
                          )}
                        </td>

                        {/* Visits */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              value={c.actual.visits}
                              onChange={(e) => handleUpdateField(month, 'visits', Math.max(0, parseInt(e.target.value) || 0))}
                              className={`w-18 px-2 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.visCheck.isBehind ? 'border-rose-400 text-rose-600 dark:text-rose-400 bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[11px] text-slate-400 font-sans">
                              / {formatNumber(Math.round(c.plan.visits))}
                            </span>
                          </div>
                          {c.visCheck.isBehind && (
                            <div className="text-[10px] text-[#FF6F59] font-sans font-semibold mt-0.5">
                              {Math.abs(Math.round(c.visCheck.pctDiff))}% behind
                            </div>
                          )}
                        </td>

                        {/* Nurses */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              value={c.actual.nurses}
                              onChange={(e) => handleUpdateField(month, 'nurses', Math.max(0, parseInt(e.target.value) || 0))}
                              className={`w-18 px-2 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.nurCheck.isBehind ? 'border-rose-400 text-rose-600 dark:text-rose-400 bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[11px] text-slate-400 font-sans">
                              / {formatNumber(Math.round(c.plan.nurses))}
                            </span>
                          </div>
                          {c.nurCheck.isBehind && (
                            <div className="text-[10px] text-[#FF6F59] font-sans font-semibold mt-0.5">
                              {Math.abs(Math.round(c.nurCheck.pctDiff))}% behind
                            </div>
                          )}
                        </td>

                        {/* Monthly Net */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={c.actual.net}
                              onChange={(e) => handleUpdateField(month, 'net', parseInt(e.target.value) || 0)}
                              className={`w-24 px-2 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.netCheck.isBehind ? 'border-rose-400 text-rose-600 dark:text-rose-400 bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[11px] text-slate-400 font-sans">
                              / {formatRM(c.plan.net, { compact: true })}
                            </span>
                          </div>
                          {c.netCheck.isBehind && (
                            <div className="text-[10px] text-[#FF6F59] font-sans font-semibold mt-0.5">
                              {Math.abs(Math.round(c.netCheck.pctDiff))}% behind target
                            </div>
                          )}
                        </td>

                        {/* 20% Tolerance Flag */}
                        <td className="py-3 px-4 text-center">
                          {c.hasAnyLag ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-sans font-bold rounded bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60">
                              <AlertTriangle className="w-3 h-3 text-[#FF6F59]" />
                              <span>&gt;20% Behind</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-sans font-semibold rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300">
                              <CheckCircle className="w-3 h-3" />
                              <span>On Track</span>
                            </span>
                          )}
                        </td>

                        {/* Delete */}
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDeleteMonth(month)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded"
                            title="Delete month"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Add Month Toolbar */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-600 dark:text-slate-300 font-medium">Add Operating Month:</span>
              <select
                value={selectedMonthToAdd}
                onChange={(e) => setSelectedMonthToAdd(parseInt(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs min-h-[38px]"
              >
                {Array.from({ length: 60 }, (_, i) => i + 1).map((mNum) => (
                  <option key={mNum} value={mNum} disabled={actuals.some((a) => a.month === mNum)}>
                    Month {mNum} {actuals.some((a) => a.month === mNum) ? '(Already entered)' : ''}
                  </option>
                ))}
              </select>
              <button
                onClick={handleAddMonth}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00463C] text-white hover:bg-emerald-900 font-semibold transition-colors min-h-[38px]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Month</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-400">
              Flags highlight variances where actual delivery is &lt;80% of model baseline.
            </div>
          </div>
        </div>

        {/* Dual Line / Bar Plot for Visits (Plan vs Actual) */}
        {comparisons.length > 0 && (
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                Completed Visits: Plan vs Actual
              </span>
              <div className="flex items-center gap-4 text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-[#00463C] dark:bg-[#E6F5C8]" />
                  <span>Model Plan</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-amber-500" />
                  <span>Actual Delivery</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-[#FF6F59]" />
                  <span>&gt;20% Behind</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2">
              {comparisons.map((c) => {
                const planV = Math.round(c.plan.visits);
                const actV = c.actual.visits;
                const maxBar = Math.max(1, planV, actV);
                const planHeight = (planV / maxBar) * 60;
                const actHeight = (actV / maxBar) * 60;

                return (
                  <div key={c.actual.month} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700/60 space-y-2">
                    <div className="flex justify-between items-center text-xs font-semibold">
                      <span className="text-slate-900 dark:text-white">Month {c.actual.month}</span>
                      {c.visCheck.isBehind && (
                        <span className="w-2 h-2 rounded-full bg-[#FF6F59]" title=">20% Behind" />
                      )}
                    </div>

                    <div className="h-16 flex items-end justify-center gap-2 pt-2 border-b border-slate-200 dark:border-slate-700">
                      {/* Plan Bar */}
                      <div className="w-4 bg-[#00463C] dark:bg-[#E6F5C8] rounded-t-xs transition-all" style={{ height: `${planHeight}px` }} title={`Plan: ${planV}`} />
                      {/* Actual Bar */}
                      <div
                        className={`w-4 rounded-t-xs transition-all ${c.visCheck.isBehind ? 'bg-[#FF6F59]' : 'bg-amber-500'}`}
                        style={{ height: `${actHeight}px` }}
                        title={`Actual: ${actV}`}
                      />
                    </div>

                    <div className="text-[10px] font-mono text-center">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{actV}</span>
                      <span className="text-slate-400"> / {planV}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </section>
  );
};
