import React, { useState } from 'react';
import { SimulationResult, ActualMonthData } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { DEFAULT_SAMPLE_ACTUALS } from '../utils/storage.ts';
import { Activity, Plus, Trash2, AlertTriangle, CheckCircle } from 'lucide-react';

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
      ft: planRow ? parseFloat(planRow.ft.toFixed(1)) : 0,
      pt: planRow ? parseFloat(planRow.pt.toFixed(1)) : 15,
      doctors: planRow ? parseFloat(planRow.doctors.toFixed(1)) : 0,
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
      if (plan >= 0) {
        if (actual < plan * 0.8) {
          const pctDiff = plan > 0 ? ((actual - plan) / plan) * 100 : -100;
          return { isBehind: true, pctDiff };
        }
      } else {
        if (actual < plan * 1.2) {
          const pctDiff = ((actual - plan) / Math.abs(plan)) * 100;
          return { isBehind: true, pctDiff };
        }
      }
      const pctDiff = plan !== 0 ? ((actual - plan) / Math.abs(plan)) * 100 : 0;
      return { isBehind: false, pctDiff };
    }
  };

  const comparisons = actuals.map((actual) => {
    const plan = result.months.find((m) => m.m === actual.month) || {
      newPatients: 0,
      visits: 0,
      ft: 0,
      pt: 0,
      doctors: 0,
      net: 0,
    };

    const patCheck = checkIsBehind(actual.newPatients, plan.newPatients);
    const visCheck = checkIsBehind(actual.visits, plan.visits);
    const ftCheck = checkIsBehind(actual.ft, plan.ft);
    const ptCheck = checkIsBehind(actual.pt, plan.pt);
    const docCheck = checkIsBehind(actual.doctors, plan.doctors);
    const netCheck = checkIsBehind(actual.net, plan.net, true);

    const hasAnyLag = patCheck.isBehind || visCheck.isBehind || ftCheck.isBehind || ptCheck.isBehind || docCheck.isBehind || netCheck.isBehind;
    const diffNet = actual.net - plan.net;

    return {
      actual,
      plan,
      patCheck,
      visCheck,
      ftCheck,
      ptCheck,
      docCheck,
      netCheck,
      hasAnyLag,
      diffNet,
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
              <Activity className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Actual Results vs Plan Tracker
              </h2>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              Compare actual operational delivery against simulation forecasts across full-timers, part-time nurses, and doctors. Metrics falling &gt;20% behind are highlighted in coral.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleLoadSampleActuals}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#DBE2EF] border border-[#3F72AF]/40 dark:border-[#3F72AF]/60 hover:bg-[#DBE2EF]/80 transition-colors min-h-[38px]"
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
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50 text-[#B3341F] dark:text-[#FF8B78]'
              : 'bg-[#DBE2EF]/50 dark:bg-[#112D4E]/50 border border-[#3F72AF]/30 dark:border-[#3F72AF]/50 text-[#112D4E] dark:text-[#DBE2EF]'
          }`}>
            <div className="flex items-center gap-2 font-medium">
              {totalFlags > 0 ? (
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#FF6F59]" />
              ) : (
                <CheckCircle className="w-4 h-4 shrink-0 text-[#3F72AF] dark:text-[#7FA8D9]" />
              )}
              <span>
                {totalFlags > 0
                  ? `${totalFlags} month(s) contain metrics falling more than 20% behind the simulation forecast.`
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
                  <th scope="col" className="py-3 px-3 min-w-[70px]">Month</th>
                  <th scope="col" className="py-3 px-3 min-w-[130px]">New Patients</th>
                  <th scope="col" className="py-3 px-3 min-w-[130px]">Visits</th>
                  <th scope="col" className="py-3 px-3 min-w-[130px]">Full-timers</th>
                  <th scope="col" className="py-3 px-3 min-w-[130px]">PT Nurses</th>
                  <th scope="col" className="py-3 px-3 min-w-[130px]">Doctors</th>
                  <th scope="col" className="py-3 px-3 min-w-[170px]">Monthly Result</th>
                  <th scope="col" className="py-3 px-3 text-right min-w-[120px]">Difference</th>
                  <th scope="col" className="py-3 px-2 text-right w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums text-xs">
                {comparisons.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 text-xs font-sans">
                      No actual results entered yet. Click &quot;Add Operating Month&quot; below or load sample pilot actuals.
                    </td>
                  </tr>
                ) : (
                  comparisons.map((c) => {
                    const month = c.actual.month;
                    return (
                      <tr key={month} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-3 font-sans font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          Month {month}
                        </td>

                        {/* New Patients */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="0"
                              value={c.actual.newPatients}
                              onChange={(e) => handleUpdateField(month, 'newPatients', Math.max(0, parseInt(e.target.value) || 0))}
                              className={`w-14 px-1.5 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.patCheck.isBehind ? 'border-rose-400 text-[#B3341F] dark:text-[#FF8B78] bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[10px] text-slate-400 font-sans">/ {formatNumber(Math.round(c.plan.newPatients))}</span>
                          </div>
                        </td>

                        {/* Visits */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="0"
                              value={c.actual.visits}
                              onChange={(e) => handleUpdateField(month, 'visits', Math.max(0, parseInt(e.target.value) || 0))}
                              className={`w-14 px-1.5 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.visCheck.isBehind ? 'border-rose-400 text-[#B3341F] dark:text-[#FF8B78] bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[10px] text-slate-400 font-sans">/ {formatNumber(Math.round(c.plan.visits))}</span>
                          </div>
                        </td>

                        {/* Full-timers */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={c.actual.ft}
                              onChange={(e) => handleUpdateField(month, 'ft', Math.max(0, parseFloat(e.target.value) || 0))}
                              className={`w-14 px-1.5 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.ftCheck.isBehind ? 'border-rose-400 text-[#B3341F] dark:text-[#FF8B78] bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[10px] text-slate-400 font-sans">/ {c.plan.ft.toFixed(1)}</span>
                          </div>
                        </td>

                        {/* Part-time Nurses */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={c.actual.pt}
                              onChange={(e) => handleUpdateField(month, 'pt', Math.max(0, parseFloat(e.target.value) || 0))}
                              className={`w-14 px-1.5 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.ptCheck.isBehind ? 'border-rose-400 text-[#B3341F] dark:text-[#FF8B78] bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[10px] text-slate-400 font-sans">/ {c.plan.pt.toFixed(1)}</span>
                          </div>
                        </td>

                        {/* Doctors */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={c.actual.doctors}
                              onChange={(e) => handleUpdateField(month, 'doctors', Math.max(0, parseFloat(e.target.value) || 0))}
                              className={`w-14 px-1.5 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.docCheck.isBehind ? 'border-rose-400 text-[#B3341F] dark:text-[#FF8B78] bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[10px] text-slate-400 font-sans">/ {c.plan.doctors.toFixed(1)}</span>
                          </div>
                        </td>

                        {/* Monthly Result */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              value={c.actual.net}
                              onChange={(e) => handleUpdateField(month, 'net', parseInt(e.target.value) || 0)}
                              className={`w-20 px-1.5 py-1 text-xs rounded border bg-white dark:bg-slate-900 font-bold ${
                                c.netCheck.isBehind ? 'border-rose-400 text-[#B3341F] dark:text-[#FF8B78] bg-rose-50/50' : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                              }`}
                            />
                            <span className="text-[10px] text-slate-400 font-sans">/ {formatRM(c.plan.net, { compact: true })}</span>
                          </div>
                        </td>

                        {/* Difference */}
                        <td className="py-3 px-3 text-right font-bold whitespace-nowrap">
                          <span className={c.diffNet >= 0 ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}>
                            {c.diffNet >= 0 ? '+' : ''}{formatRM(c.diffNet)}
                          </span>
                        </td>

                        {/* Delete */}
                        <td className="py-3 px-2 text-right">
                          <button
                            onClick={() => handleDeleteMonth(month)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded"
                            title="Delete month"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 font-semibold transition-colors min-h-[38px]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Month</span>
              </button>
            </div>

            <div className="text-[11px] text-slate-400">
              Difference shows actual net minus model forecast. Values &gt;20% behind baseline are highlighted.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
