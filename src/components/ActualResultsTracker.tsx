import React, { useState, useEffect } from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult, ActualMonthData } from '../types.ts';
import { formatRM, formatNumber, calculateChartTicks } from '../utils/format.ts';
import { Activity, Plus, Trash2, AlertTriangle, CheckCircle, TrendingDown, TrendingUp, LineChart } from 'lucide-react';

interface ActualResultsTrackerProps {
  inputs: Inputs;
  result: SimulationResult;
  actuals: ActualMonthData[];
  onUpdateActuals: (actuals: ActualMonthData[]) => void;
}

interface CellInputProps {
  value: number;
  onCommit: (val: number) => void;
  allowNegative?: boolean;
  step?: number;
  className?: string;
  title?: string;
}

const CellNumberInput: React.FC<CellInputProps> = ({
  value,
  onCommit,
  allowNegative = false,
  step = 1,
  className = '',
  title,
}) => {
  const [localStr, setLocalStr] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState<boolean>(false);

  useEffect(() => {
    if (!isFocused) {
      setLocalStr(String(value));
    }
  }, [value, isFocused]);

  const commitValue = () => {
    const trimmed = localStr.trim();
    if (trimmed === '' || isNaN(Number(trimmed))) {
      setLocalStr(String(value));
      return;
    }
    let parsed = step < 1 ? parseFloat(trimmed) : parseInt(trimmed, 10);
    if (!allowNegative && parsed < 0) parsed = 0;
    setLocalStr(String(parsed));
    if (parsed !== value) {
      onCommit(parsed);
    }
  };

  return (
    <input
      type="number"
      step={step}
      title={title}
      value={localStr}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => setLocalStr(e.target.value)}
      onBlur={() => {
        setIsFocused(false);
        commitValue();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commitValue();
          (e.target as HTMLInputElement).blur();
        } else if (e.key === 'Escape') {
          setLocalStr(String(value));
          (e.target as HTMLInputElement).blur();
        }
      }}
      className={className}
    />
  );
};

export const ActualResultsTracker: React.FC<ActualResultsTrackerProps> = ({
  inputs,
  result,
  actuals,
  onUpdateActuals,
}) => {
  const [selectedMonthToAdd, setSelectedMonthToAdd] = useState<number>(
    actuals.length > 0 ? Math.max(...actuals.map((a) => a.month)) + 1 : 1
  );
  const [chartMetric, setChartMetric] = useState<'patients' | 'visits' | 'providers' | 'net'>('patients');
  const [confirmDeleteMonth, setConfirmDeleteMonth] = useState<number | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);

  const handleAddMonth = () => {
    if (actuals.some((a) => a.month === selectedMonthToAdd)) return;
    const planRow = result.months.find((m) => m.m === selectedMonthToAdd);
    const newEntry: ActualMonthData = {
      month: selectedMonthToAdd,
      ft: planRow ? parseFloat(planRow.ft.toFixed(1)) : 4,
      pt: planRow ? parseFloat(planRow.pt.toFixed(1)) : 10,
      doctors: planRow ? parseFloat(planRow.doctors.toFixed(1)) : 2,
      marketingSpend: planRow ? Math.round(planRow.patientMarketing) : 3000,
      paidPatients: planRow ? Math.round(planRow.paidPatients) : 15,
      directNurses: 1,
      recruitmentSpend: planRow ? Math.round(planRow.nurseMarketing) : 200,
      partnerNurses: planRow ? Math.round(planRow.partnerNurses) : 0,
      commissionPaid: planRow ? Math.round(planRow.affiliate) : 0,
      visits: planRow ? Math.round(planRow.visits) : 15,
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
    setConfirmDeleteMonth(null);
  };

  const handleClearActuals = () => {
    onUpdateActuals([]);
    setConfirmClearAll(false);
  };

  const comparisons = actuals.map((actual) => {
    const plan = result.months.find((m) => m.m === actual.month) || {
      newPatients: 0,
      paidPatients: 0,
      patientMarketing: 0,
      visits: 0,
      ft: 0,
      pt: 0,
      doctors: 0,
      nurseMarketing: 0,
      partnerNurses: 0,
      affiliate: 0,
      net: 0,
      income: 0,
    };

    const actualPatientCAC = actual.paidPatients > 0 ? actual.marketingSpend / actual.paidPatients : 0;
    const planPatientCAC = inputs.patientCost;

    const actualNurseCAC = actual.directNurses > 0 ? actual.recruitmentSpend / actual.directNurses : 0;
    const planNurseCAC = inputs.nurseCost;

    const diffNet = actual.net - plan.net;
    const isLagging = diffNet < -plan.income * 0.2 || actual.visits < plan.visits * 0.8;

    return {
      actual,
      plan,
      actualPatientCAC,
      planPatientCAC,
      actualNurseCAC,
      planNurseCAC,
      diffNet,
      isLagging,
    };
  });

  const totalFlags = comparisons.filter((c) => c.isLagging).length;

  // Chart data preparation
  const chartData = comparisons.map((c) => {
    const m = c.actual.month;
    let actVal = 0;
    let planVal = 0;

    if (chartMetric === 'patients') {
      actVal = c.actual.paidPatients;
      planVal = c.plan.paidPatients;
    } else if (chartMetric === 'visits') {
      actVal = c.actual.visits;
      planVal = c.plan.visits;
    } else if (chartMetric === 'providers') {
      actVal = c.actual.ft + c.actual.pt + c.actual.doctors;
      planVal = c.plan.ft + c.plan.pt + c.plan.doctors;
    } else if (chartMetric === 'net') {
      actVal = c.actual.net;
      planVal = c.plan.net;
    }

    return { month: m, actual: actVal, plan: planVal };
  });

  const allVals = chartData.flatMap((d) => [d.actual, d.plan]);
  const minVal = allVals.length > 0 ? Math.min(0, ...allVals) : 0;
  const maxVal = allVals.length > 0 ? Math.max(10, ...allVals) : 10;
  const chartTicks = calculateChartTicks(minVal, maxVal, 4);
  const chartMin = Math.min(minVal, chartTicks[0]);
  const chartMax = Math.max(maxVal, chartTicks[chartTicks.length - 1]);
  const yRange = chartMax - chartMin || 1;

  const width = 640;
  const height = 180;
  const padLeft = 60;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 30;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const getY = (val: number) => padTop + plotHeight * (1 - (val - chartMin) / yRange);
  const getX = (idx: number) => {
    if (chartData.length <= 1) return padLeft + plotWidth / 2;
    return padLeft + (idx / (chartData.length - 1)) * plotWidth;
  };

  const planPath = chartData.length > 0
    ? `M ${getX(0)} ${getY(chartData[0].plan)} ` + chartData.slice(1).map((d, i) => `L ${getX(i + 1)} ${getY(d.plan)}`).join(' ')
    : '';

  const actualPath = chartData.length > 0
    ? `M ${getX(0)} ${getY(chartData[0].actual)} ` + chartData.slice(1).map((d, i) => `L ${getX(i + 1)} ${getY(d.actual)}`).join(' ')
    : '';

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
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
              Track actual providers, patient marketing spend, nurse recruitment conversions, and partner commissions. Compares actual cost per conversion against planned inputs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actuals.length > 0 && (
              confirmClearAll ? (
                <div className="flex items-center gap-1.5 p-1 bg-rose-50 dark:bg-rose-950 border border-rose-300 dark:border-rose-800 rounded-lg">
                  <span className="text-xs text-rose-700 dark:text-rose-300 font-medium">Clear all months?</span>
                  <button
                    onClick={handleClearActuals}
                    className="px-2.5 py-1 text-xs font-bold rounded bg-rose-600 text-white hover:bg-rose-700 min-h-[32px]"
                    aria-label="Confirm clear all actual records"
                  >
                    Yes, Clear
                  </button>
                  <button
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 min-h-[32px]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmClearAll(true)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-300/60 dark:border-rose-800/60 transition-colors min-h-[44px]"
                  aria-label="Clear all actual entries"
                >
                  Clear All Months
                </button>
              )
            )}
          </div>
        </div>

        {/* Status Alert if Lagging Behind Plan */}
        {totalFlags > 0 && (
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/40 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <span className="font-bold text-amber-900 dark:text-amber-200">
                Operating Discrepancy Alert: {totalFlags} {totalFlags === 1 ? 'month' : 'months'} trailing planned commercial benchmarks
              </span>
              <p className="text-amber-800/90 dark:text-amber-300/80">
                Review visit volumes and marketing efficiency below. Red highlighted cells indicate where conversion costs or cancellations diverge from baseline model expectations.
              </p>
            </div>
          </div>
        )}

        {/* Actual vs Plan Line Chart */}
        {actuals.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <LineChart className="w-4 h-4 text-[#3F72AF] dark:text-[#7FA8D9]" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Actual against Plan Comparison Chart
                </span>
              </div>

              {/* Metric selector tabs */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-medium">
                {(
                  [
                    { id: 'patients', label: 'Paid Patients' },
                    { id: 'visits', label: 'Visits' },
                    { id: 'providers', label: 'Providers' },
                    { id: 'net', label: 'Monthly Result' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setChartMetric(tab.id)}
                    className={`px-3 py-1.5 rounded-md transition-colors min-h-[36px] ${
                      chartMetric === tab.id
                        ? 'bg-white dark:bg-slate-900 font-bold text-[#112D4E] dark:text-[#DBE2EF] shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* SVG Chart */}
            <div className="w-full overflow-x-auto">
              <div className="min-w-[500px]">
                <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
                  {/* Grid Lines */}
                  {chartTicks.map((tick) => {
                    const gy = getY(tick);
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={gy}
                          x2={width - padRight}
                          y2={gy}
                          stroke="#E2E8F0"
                          strokeDasharray={tick === 0 ? 'none' : '3 3'}
                          strokeWidth={tick === 0 ? 1.5 : 1}
                        />
                        <text
                          x={padLeft - 8}
                          y={gy + 3}
                          fontSize="10"
                          fill="#94A3B8"
                          textAnchor="end"
                          fontFamily="monospace"
                        >
                          {chartMetric === 'net' ? formatRM(tick, { compact: true }) : formatNumber(tick)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Plan Line (dashed) */}
                  <path d={planPath} fill="none" stroke="#3F72AF" strokeWidth="2" strokeDasharray="4 4" opacity={0.8} />

                  {/* Actual Line (solid) */}
                  <path d={actualPath} fill="none" stroke="#112D4E" strokeWidth="2.5" />

                  {/* Points */}
                  {chartData.map((d, i) => {
                    const gx = getX(i);
                    const py = getY(d.plan);
                    const ay = getY(d.actual);
                    return (
                      <g key={d.month}>
                        <circle cx={gx} cy={py} r="3.5" fill="#3F72AF" />
                        <circle cx={gx} cy={ay} r="4" fill="#112D4E" stroke="#FFFFFF" strokeWidth="1.5" />
                        <text x={gx} y={height - 8} fontSize="10" fill="#64748B" textAnchor="middle" fontFamily="monospace">
                          M{d.month}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Legend */}
                <div className="flex items-center justify-center gap-6 text-xs pt-2">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-0.5 bg-[#112D4E] dark:bg-white inline-block" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Actual Outcome</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-0.5 border-t-2 border-dashed border-[#3F72AF] inline-block" />
                    <span className="text-slate-500 dark:text-slate-400">Planned Projection</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Data Entry Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider">
                  <th scope="col" className="py-3 px-3">Month</th>
                  <th scope="col" className="py-3 px-3">Providers (FT/PT/Doc)</th>
                  <th scope="col" className="py-3 px-3">Patient Ad Spend & Paid</th>
                  <th scope="col" className="py-3 px-3">Direct Nurse Recruits & Spend</th>
                  <th scope="col" className="py-3 px-3">Partners (Nurses / Comm)</th>
                  <th scope="col" className="py-3 px-3">Completed Visits</th>
                  <th scope="col" className="py-3 px-3">Monthly Result (Net)</th>
                  <th scope="col" className="py-3 px-3 text-right">Variance vs Plan</th>
                  <th scope="col" className="py-3 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {comparisons.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 dark:text-slate-500 font-sans">
                      No actual operating months recorded yet. Use the selector below to record Month 1 pilot results.
                    </td>
                  </tr>
                ) : (
                  comparisons.map((c) => {
                    const month = c.actual.month;
                    const patientCacHigher = c.actualPatientCAC > c.planPatientCAC * 1.1;
                    const nurseCacHigher = c.actualNurseCAC > c.planNurseCAC * 1.1;

                    return (
                      <tr key={month} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-3 font-sans font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          Month {month}
                        </td>

                        {/* Headcount FT / PT / Doc */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1">
                            <CellNumberInput
                              step={0.1}
                              title="Full-time staff"
                              value={c.actual.ft}
                              onCommit={(v) => handleUpdateField(month, 'ft', v)}
                              className="w-12 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold min-h-[34px]"
                            />
                            <span>/</span>
                            <CellNumberInput
                              step={0.1}
                              title="Part-time nurses"
                              value={c.actual.pt}
                              onCommit={(v) => handleUpdateField(month, 'pt', v)}
                              className="w-12 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold min-h-[34px]"
                            />
                            <span>/</span>
                            <CellNumberInput
                              step={0.1}
                              title="Part-time doctors"
                              value={c.actual.doctors}
                              onCommit={(v) => handleUpdateField(month, 'doctors', v)}
                              className="w-12 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold min-h-[34px]"
                            />
                          </div>
                        </td>

                        {/* Patient Marketing */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-400">Spend:</span>
                              <CellNumberInput
                                value={c.actual.marketingSpend}
                                onCommit={(v) => handleUpdateField(month, 'marketingSpend', v)}
                                className="w-16 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[34px]"
                              />
                              <span className="text-[11px] text-slate-400">Paid:</span>
                              <CellNumberInput
                                value={c.actual.paidPatients}
                                onCommit={(v) => handleUpdateField(month, 'paidPatients', v)}
                                className="w-12 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[34px]"
                              />
                            </div>
                            <div className="flex items-center gap-1 text-[11px]">
                              <span className="text-slate-400">CAC:</span>
                              <span className={patientCacHigher ? 'text-[#B3341F] dark:text-[#FF8B78] font-bold' : 'text-[#3F72AF] dark:text-[#7FA8D9] font-bold'}>
                                {formatRM(c.actualPatientCAC)}
                              </span>
                              <span className="text-[11px] text-slate-400 font-sans">
                                (Plan: {formatRM(c.planPatientCAC)})
                              </span>
                              {patientCacHigher ? (
                                <TrendingUp className="w-3 h-3 text-[#B3341F] dark:text-[#FF8B78]" />
                              ) : (
                                <TrendingDown className="w-3 h-3 text-[#3F72AF] dark:text-[#7FA8D9]" />
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Nurse Direct Recruitment */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-400">Nurses:</span>
                              <CellNumberInput
                                value={c.actual.directNurses}
                                onCommit={(v) => handleUpdateField(month, 'directNurses', v)}
                                className="w-12 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[34px]"
                              />
                              <span className="text-[11px] text-slate-400">Spend:</span>
                              <CellNumberInput
                                value={c.actual.recruitmentSpend}
                                onCommit={(v) => handleUpdateField(month, 'recruitmentSpend', v)}
                                className="w-14 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[34px]"
                              />
                            </div>
                            <div className="flex items-center gap-1 text-[11px]">
                              <span className="text-slate-400">CAC:</span>
                              <span className={nurseCacHigher ? 'text-[#B3341F] dark:text-[#FF8B78] font-bold' : 'text-[#3F72AF] dark:text-[#7FA8D9] font-bold'}>
                                {formatRM(c.actualNurseCAC)}
                              </span>
                              <span className="text-[11px] text-slate-400 font-sans">
                                (Plan: {formatRM(c.planNurseCAC)})
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Partner Channel */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-400">Nurses:</span>
                            <CellNumberInput
                              value={c.actual.partnerNurses}
                              onCommit={(v) => handleUpdateField(month, 'partnerNurses', v)}
                              className="w-12 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[34px]"
                            />
                            <span className="text-[11px] text-slate-400">Comm:</span>
                            <CellNumberInput
                              value={c.actual.commissionPaid}
                              onCommit={(v) => handleUpdateField(month, 'commissionPaid', v)}
                              className="w-16 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[34px]"
                            />
                          </div>
                        </td>

                        {/* Visits */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1">
                            <CellNumberInput
                              value={c.actual.visits}
                              onCommit={(v) => handleUpdateField(month, 'visits', v)}
                              className="w-14 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[34px]"
                            />
                            <span className="text-[11px] text-slate-400 font-sans">/ {formatNumber(Math.round(c.plan.visits))}</span>
                          </div>
                        </td>

                        {/* Monthly Result (Allows Negative Numbers) */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1">
                            <CellNumberInput
                              allowNegative={true}
                              value={c.actual.net}
                              onCommit={(v) => handleUpdateField(month, 'net', v)}
                              className="w-20 px-1 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[34px]"
                            />
                            <span className="text-[11px] text-slate-400 font-sans">/ {formatRM(c.plan.net, { compact: true })}</span>
                          </div>
                        </td>

                        {/* Difference */}
                        <td className="py-3 px-3 text-right font-bold whitespace-nowrap">
                          <span className={c.diffNet >= 0 ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}>
                            {c.diffNet >= 0 ? '+' : ''}{formatRM(c.diffNet)}
                          </span>
                        </td>

                        {/* Delete with Confirmation */}
                        <td className="py-3 px-2 text-right">
                          {confirmDeleteMonth === month ? (
                            <div className="flex items-center gap-1 justify-end">
                              <button
                                onClick={() => handleDeleteMonth(month)}
                                className="px-2 py-0.5 text-[10px] font-bold rounded bg-rose-600 text-white min-h-[28px]"
                                aria-label={`Confirm delete Month ${month}`}
                              >
                                Delete
                              </button>
                              <button
                                onClick={() => setConfirmDeleteMonth(null)}
                                className="px-1 py-0.5 text-[10px] text-slate-500 min-h-[28px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteMonth(month)}
                              className="text-slate-400 hover:text-rose-600 p-1.5 rounded min-h-[34px] min-w-[34px] inline-flex items-center justify-center"
                              title={`Delete month ${month}`}
                              aria-label={`Delete month ${month}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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
                onChange={(e) => setSelectedMonthToAdd(parseInt(e.target.value, 10))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs min-h-[44px]"
              >
                {Array.from({ length: 60 }, (_, i) => i + 1).map((mNum) => (
                  <option key={mNum} value={mNum} disabled={actuals.some((a) => a.month === mNum)}>
                    Month {mNum} {actuals.some((a) => a.month === mNum) ? '(Already entered)' : ''}
                  </option>
                ))}
              </select>
              <button
                onClick={handleAddMonth}
                className="flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 font-semibold transition-colors min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Month</span>
              </button>
            </div>

            <div className="text-[12px] text-slate-400">
              Customer acquisition cost per converted patient and nurse compared with planned model inputs.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
