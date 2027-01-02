import React, { useState, useEffect } from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult, ActualMonthData } from '../types.ts';
import { formatRM, formatNumber, calculateChartTicks } from '../utils/format.ts';
import {
  createEmptyActualMonth,
  parseNumberInput,
  calculateNurseCost,
  calculatePatientCost,
  checkMonthlyWarnings,
  MetricWarning,
} from '../utils/actuals.ts';
import { Activity, Plus, Trash2, AlertTriangle, TrendingDown, TrendingUp, LineChart } from 'lucide-react';

interface ActualResultsTrackerProps {
  inputs: Inputs;
  result: SimulationResult;
  actuals: ActualMonthData[];
  onUpdateActuals: (actuals: ActualMonthData[]) => void;
}

interface CellInputProps {
  value: number | null;
  onCommit: (val: number | null) => void;
  allowNegative?: boolean;
  step?: number;
  placeholder?: string;
  className?: string;
  title?: string;
}

export const CellNumberInput: React.FC<CellInputProps> = ({
  value,
  onCommit,
  allowNegative = false,
  step = 1,
  placeholder = '',
  className = '',
  title,
}) => {
  const [localStr, setLocalStr] = useState<string>(value !== null && value !== undefined ? String(value) : '');
  const [isFocused, setIsFocused] = useState<boolean>(false);

  useEffect(() => {
    if (!isFocused) {
      setLocalStr(value !== null && value !== undefined ? String(value) : '');
    }
  }, [value, isFocused]);

  const commitValue = () => {
    const parsed = parseNumberInput(localStr, allowNegative, step < 1);
    setLocalStr(parsed !== null ? String(parsed) : '');
    if (parsed !== value) {
      onCommit(parsed);
    }
  };

  return (
    <input
      type="number"
      step={step}
      title={title}
      placeholder={placeholder}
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
          setLocalStr(value !== null && value !== undefined ? String(value) : '');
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
    // Prompt 9 Item 4: Start every box empty, show the plan beside it as a hint only
    const newEntry = createEmptyActualMonth(selectedMonthToAdd);
    const updated = [...actuals, newEntry].sort((a, b) => a.month - b.month);
    onUpdateActuals(updated);
    setSelectedMonthToAdd(selectedMonthToAdd + 1);
  };

  const handleUpdateField = (
    month: number,
    field: keyof Omit<ActualMonthData, 'month'>,
    val: number | null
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

  // Compile comparisons and separate behind-plan warnings (Prompt 9 Item 5 & 6)
  const comparisons = actuals.map((actual) => {
    const plan = result.months.find((m) => m.m === actual.month) || {
      m: actual.month,
      newPatients: 0,
      paidPatients: 0,
      freePatients: 0,
      patientMarketing: 0,
      visits: 0,
      ft: 0,
      pt: 0,
      doctors: 0,
      newNurses: 0,
      nurseMarketing: 0,
      partnerNurses: 0,
      partners: 0,
      partnerSubscribers: 0,
      subscribers: 0,
      subscriptions: 0,
      direct: 0,
      payFt: 0,
      payPt: 0,
      payDoc: 0,
      ptEarnings: 0,
      docEarnings: 0,
      affiliate: 0,
      demand: 0,
      ftVisits: 0,
      ptVisits: 0,
      docVisits: 0,
      lostOfficeHours: 0,
      lostAfterHours: 0,
      lostDoctor: 0,
      ftBooked: 0,
      ptBooked: 0,
      docBooked: 0,
      ftEarnings: 0,
      hires: 0,
      team: 0,
      office: 0,
      hosting: 0,
      other: 0,

      oneOff: 0,
      billings: 0,
      income: 0,
      visitCosts: 0,
      net: 0,
      cumulative: 0,
    };

    // Planned spend on finding nurses in this month (nurseBudgetEarly or nurseBudgetLater)
    const planNurseAdSpend = actual.month <= 24 ? inputs.nurseBudgetEarly : inputs.nurseBudgetLater;
    const planOnboardingAndDoctorSpend = Math.max(0, plan.nurseMarketing - planNurseAdSpend);

    const actualPatientCost = calculatePatientCost(actual.marketingSpend, actual.paidPatients);
    const planPatientCost = inputs.patientCost;

    // Prompt 9 Item 5: Divide only "Spend on finding nurses" by direct nurses
    const effectiveNurseAdSpend = actual.nurseAdSpend ?? actual.recruitmentSpend ?? null;
    const actualNurseCost = calculateNurseCost(effectiveNurseAdSpend, actual.directNurses);
    const planNurseCost = inputs.nurseCost;

    const diffNet = actual.net !== null ? actual.net - plan.net : null;

    // Prompt 9 Item 6: Warn for each metric separately when >20% worse than plan
    const warnings: MetricWarning[] = checkMonthlyWarnings(actual, plan, inputs);

    return {
      actual,
      plan,
      planNurseAdSpend,
      planOnboardingAndDoctorSpend,
      actualPatientCost,
      planPatientCost,
      actualNurseCost,
      planNurseCost,
      diffNet,
      warnings,
    };
  });

  const totalWarnings = comparisons.reduce((acc, c) => acc + c.warnings.length, 0);

  // Chart data: leave empty (null) boxes out of the chart (Prompt 9 Item 4)
  const chartData = comparisons
    .map((c) => {
      const m = c.actual.month;
      let actVal: number | null = null;
      let planVal: number = 0;

      if (chartMetric === 'patients') {
        actVal = c.actual.paidPatients;
        planVal = c.plan.paidPatients;
      } else if (chartMetric === 'visits') {
        actVal = c.actual.visits;
        planVal = c.plan.visits;
      } else if (chartMetric === 'providers') {
        if (c.actual.ft !== null || c.actual.pt !== null || c.actual.doctors !== null) {
          actVal = (c.actual.ft || 0) + (c.actual.pt || 0) + (c.actual.doctors || 0);
        }
        planVal = c.plan.ft + c.plan.pt + c.plan.doctors;
      } else if (chartMetric === 'net') {
        actVal = c.actual.net;
        planVal = c.plan.net;
      }

      return { month: m, actual: actVal, plan: planVal };
    })
    .filter((d) => d.actual !== null); // Leave empty boxes out of the chart

  const allVals = chartData.flatMap((d) => [d.actual as number, d.plan]);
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

  const planPath =
    chartData.length > 0
      ? `M ${getX(0)} ${getY(chartData[0].plan)} ` +
        chartData.slice(1).map((d, i) => `L ${getX(i + 1)} ${getY(d.plan)}`).join(' ')
      : '';

  const actualPath =
    chartData.length > 0
      ? `M ${getX(0)} ${getY(chartData[0].actual!)} ` +
        chartData.slice(1).map((d, i) => `L ${getX(i + 1)} ${getY(d.actual!)}`).join(' ')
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
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
              Track actual providers, patient marketing spend, nurse recruitment conversions, and partner commissions. Unentered months start empty with planned figures shown as reference hints.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actuals.length > 0 &&
              (confirmClearAll ? (
                <div className="flex items-center gap-1.5 p-1 bg-rose-50 dark:bg-rose-950 border border-rose-300 dark:border-rose-800 rounded-lg">
                  <span className="text-[13px] text-rose-700 dark:text-rose-300 font-medium">Clear all months?</span>
                  <button
                    onClick={handleClearActuals}
                    className="px-2.5 py-1 text-[13px] font-bold rounded bg-rose-600 text-white hover:bg-rose-700 min-h-[36px] cursor-pointer"
                    aria-label="Confirm clear all actual records"
                  >
                    Yes, Clear
                  </button>
                  <button
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-1 text-[13px] text-slate-600 dark:text-slate-400 hover:text-slate-800 min-h-[36px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmClearAll(true)}
                  className="px-3.5 py-2 text-[13px] font-semibold rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-300/60 dark:border-rose-800/60 transition-colors min-h-[44px] cursor-pointer"
                  aria-label="Clear all actual entries"
                >
                  Clear All Months
                </button>
              ))}
          </div>
        </div>

        {/* Behind-plan warnings list (Prompt 9 Item 6) */}
        {totalWarnings > 0 && (
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/40 space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="font-bold text-[13px] text-amber-900 dark:text-amber-200">
                Behind-Plan Alerts ({totalWarnings} metrics diverging &gt;20% from plan)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[13px]">
              {comparisons.flatMap((c) =>
                c.warnings.map((w, idx) => (
                  <div
                    key={`${c.actual.month}-${w.metricKey}-${idx}`}
                    className="flex items-center justify-between p-2 rounded bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800"
                  >
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">Month {c.actual.month} · {w.label}: </span>
                      <span className="text-[#B3341F] dark:text-[#FF8B78] font-bold font-mono">
                        {w.metricKey === 'net' || w.metricKey === 'patientCost' || w.metricKey === 'nurseCost'
                          ? formatRM(w.actual)
                          : formatNumber(w.actual)}
                      </span>
                    </div>
                    <span className="text-amber-800 dark:text-amber-300 text-[13px] font-medium">
                      {w.thresholdDescription}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Actual vs Plan Line Chart (Only plots entered months) */}
        {chartData.length > 0 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <LineChart className="w-4 h-4 text-[#3F72AF] dark:text-[#7FA8D9]" />
                <span className="text-[13px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Actual against Plan Comparison Chart
                </span>
              </div>

              {/* Metric selector tabs */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-[13px] font-medium">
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
                    className={`px-3 py-1.5 rounded-md transition-colors min-h-[38px] cursor-pointer ${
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
                          fontSize="11"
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
                    const ay = getY(d.actual!);
                    return (
                      <g key={d.month}>
                        <circle cx={gx} cy={py} r="3.5" fill="#3F72AF" />
                        <circle cx={gx} cy={ay} r="4" fill="#112D4E" stroke="#FFFFFF" strokeWidth="1.5" />
                        <text x={gx} y={height - 8} fontSize="11" fill="#64748B" textAnchor="middle" fontFamily="monospace">
                          M{d.month}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Legend */}
                <div className="flex items-center justify-center gap-6 text-[13px] pt-2">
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
            <table className="w-full text-left text-[13px] font-mono border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[13px] text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider">
                  <th scope="col" className="py-3 px-3">Month</th>
                  <th scope="col" className="py-3 px-3">Providers (FT/PT/Doc)</th>
                  <th scope="col" className="py-3 px-3">Patient Marketing (Spend / Paid)</th>
                  <th scope="col" className="py-3 px-3">Nurse Finding & Direct Recruits</th>
                  <th scope="col" className="py-3 px-3">Partners (Nurses / Comm)</th>
                  <th scope="col" className="py-3 px-3">Completed Visits</th>
                  <th scope="col" className="py-3 px-3">Monthly Result (Net)</th>
                  <th scope="col" className="py-3 px-3 text-right">Variance</th>
                  <th scope="col" className="py-3 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                {comparisons.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 dark:text-slate-500 font-sans">
                      No actual operating months recorded yet. Use the selector below to add an operating month.
                    </td>
                  </tr>
                ) : (
                  comparisons.map((c) => {
                    const month = c.actual.month;
                    const effectiveNurseAdSpend = c.actual.nurseAdSpend ?? c.actual.recruitmentSpend ?? null;
                    const patientCostHigher = c.actualPatientCost !== null && c.actualPatientCost > c.planPatientCost * 1.2;
                    const nurseCostHigher = c.actualNurseCost !== null && c.actualNurseCost > c.planNurseCost * 1.2;

                    return (
                      <tr key={month} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-3 font-sans font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          Month {month}
                        </td>

                        {/* Headcount FT / PT / Doc */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1">
                              <CellNumberInput
                                step={0.1}
                                title="Full-time staff"
                                placeholder={c.plan.ft.toFixed(1)}
                                value={c.actual.ft}
                                onCommit={(v) => handleUpdateField(month, 'ft', v)}
                                className="w-14 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold min-h-[38px]"
                              />
                              <span>/</span>
                              <CellNumberInput
                                step={0.1}
                                title="Part-time nurses"
                                placeholder={c.plan.pt.toFixed(1)}
                                value={c.actual.pt}
                                onCommit={(v) => handleUpdateField(month, 'pt', v)}
                                className="w-14 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold min-h-[38px]"
                              />
                              <span>/</span>
                              <CellNumberInput
                                step={0.1}
                                title="Part-time doctors"
                                placeholder={c.plan.doctors.toFixed(1)}
                                value={c.actual.doctors}
                                onCommit={(v) => handleUpdateField(month, 'doctors', v)}
                                className="w-14 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold min-h-[38px]"
                              />
                            </div>
                            <div className="text-[13px] text-slate-400 font-sans">
                              Plan: {c.plan.ft.toFixed(1)} / {c.plan.pt.toFixed(1)} / {c.plan.doctors.toFixed(1)}
                            </div>
                          </div>
                        </td>

                        {/* Patient Marketing */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <CellNumberInput
                                title="Patient marketing spend (RM)"
                                placeholder={String(Math.round(c.plan.patientMarketing))}
                                value={c.actual.marketingSpend}
                                onCommit={(v) => handleUpdateField(month, 'marketingSpend', v)}
                                className="w-20 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[38px]"
                              />
                              <CellNumberInput
                                title="Paid patients acquired"
                                placeholder={String(Math.round(c.plan.paidPatients))}
                                value={c.actual.paidPatients}
                                onCommit={(v) => handleUpdateField(month, 'paidPatients', v)}
                                className="w-14 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[38px]"
                              />
                            </div>
                            <div className="flex items-center gap-1 text-[13px]">
                              <span className="text-slate-400 font-sans">Cost/pt:</span>
                              {c.actualPatientCost !== null ? (
                                <>
                                  <span className={patientCostHigher ? 'text-[#B3341F] dark:text-[#FF8B78] font-bold' : 'text-[#3F72AF] dark:text-[#7FA8D9] font-bold'}>
                                    {formatRM(c.actualPatientCost)}
                                  </span>
                                  {patientCostHigher ? (
                                    <TrendingUp className="w-3 h-3 text-[#B3341F] dark:text-[#FF8B78]" />
                                  ) : (
                                    <TrendingDown className="w-3 h-3 text-[#3F72AF] dark:text-[#7FA8D9]" />
                                  )}
                                </>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                              <span className="text-slate-400 font-sans ml-1">(Plan: {formatRM(c.planPatientCost)})</span>
                            </div>
                          </div>
                        </td>

                        {/* Nurse Recruitment (Prompt 9 Item 5: separate spend on finding nurses) */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <CellNumberInput
                                title="Direct nurses recruited"
                                placeholder={Math.max(0, c.plan.newNurses - c.plan.partnerNurses).toFixed(1)}
                                value={c.actual.directNurses}
                                onCommit={(v) => handleUpdateField(month, 'directNurses', v)}
                                className="w-14 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[38px]"
                              />
                              <CellNumberInput
                                title="Spend on finding nurses (RM)"
                                placeholder={String(c.planNurseAdSpend)}
                                value={effectiveNurseAdSpend}
                                onCommit={(v) => handleUpdateField(month, 'nurseAdSpend', v)}
                                className="w-20 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[38px]"
                              />
                            </div>
                            <div className="flex items-center gap-1 text-[13px]">
                              <span className="text-slate-400 font-sans">Cost/nurse:</span>
                              {c.actualNurseCost !== null ? (
                                <>
                                  <span className={nurseCostHigher ? 'text-[#B3341F] dark:text-[#FF8B78] font-bold' : 'text-[#3F72AF] dark:text-[#7FA8D9] font-bold'}>
                                    {formatRM(c.actualNurseCost)}
                                  </span>
                                  {nurseCostHigher ? (
                                    <TrendingUp className="w-3 h-3 text-[#B3341F] dark:text-[#FF8B78]" />
                                  ) : (
                                    <TrendingDown className="w-3 h-3 text-[#3F72AF] dark:text-[#7FA8D9]" />
                                  )}
                                </>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                              <span className="text-slate-400 font-sans ml-1">(Plan: {formatRM(c.planNurseCost)})</span>
                            </div>
                          </div>
                        </td>
                        {/* Partner Channel */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <CellNumberInput
                                title="Partner nurses"
                                placeholder={c.plan.partnerNurses.toFixed(1)}
                                value={c.actual.partnerNurses}
                                onCommit={(v) => handleUpdateField(month, 'partnerNurses', v)}
                                className="w-14 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[38px]"
                              />
                              <CellNumberInput
                                title="Partner commission paid (RM)"
                                placeholder={String(Math.round(c.plan.affiliate))}
                                value={c.actual.commissionPaid}
                                onCommit={(v) => handleUpdateField(month, 'commissionPaid', v)}
                                className="w-20 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-[38px]"
                              />
                            </div>
                            <div className="text-[13px] text-slate-400 font-sans">
                              Plan: {c.plan.partnerNurses.toFixed(1)} / {formatRM(c.plan.affiliate)}
                            </div>
                          </div>
                        </td>

                        {/* Completed Visits */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <CellNumberInput
                              title="Completed visits"
                              placeholder={String(Math.round(c.plan.visits))}
                              value={c.actual.visits}
                              onCommit={(v) => handleUpdateField(month, 'visits', v)}
                              className="w-18 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[38px]"
                            />
                            <div className="text-[13px] text-slate-400 font-sans">
                              Plan: {formatNumber(Math.round(c.plan.visits))}
                            </div>
                          </div>
                        </td>

                        {/* Monthly Result (Net, allows negative) */}
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <CellNumberInput
                              allowNegative={true}
                              title="Monthly net result (RM)"
                              placeholder={String(Math.round(c.plan.net))}
                              value={c.actual.net}
                              onCommit={(v) => handleUpdateField(month, 'net', v)}
                              className="w-24 px-1.5 py-1 text-[13px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold min-h-[38px]"
                            />
                            <div className="text-[13px] text-slate-400 font-sans">
                              Plan: {formatRM(c.plan.net, { compact: true })}
                            </div>
                          </div>
                        </td>

                        {/* Net Variance vs Plan */}
                        <td className="py-3 px-3 text-right font-bold whitespace-nowrap">
                          {c.diffNet !== null ? (
                            <span className={c.diffNet >= 0 ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}>
                              {c.diffNet >= 0 ? '+' : ''}{formatRM(c.diffNet)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal">—</span>
                          )}
                        </td>

                        {/* Delete with Confirmation */}
                        <td className="py-3 px-2 text-right">
                          {confirmDeleteMonth === month ? (
                            <div className="flex items-center gap-1 justify-end">
                              <button
                                onClick={() => handleDeleteMonth(month)}
                                className="px-2 py-1 text-[13px] font-bold rounded bg-rose-600 text-white min-h-[34px] cursor-pointer"
                                aria-label={`Confirm delete Month ${month}`}
                              >
                                Delete
                              </button>
                              <button
                                onClick={() => setConfirmDeleteMonth(null)}
                                className="px-1.5 py-1 text-[13px] text-slate-500 min-h-[34px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteMonth(month)}
                              className="text-slate-400 hover:text-rose-600 p-2 rounded min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer"
                              title={`Delete month ${month}`}
                              aria-label={`Delete month ${month}`}
                            >
                              <Trash2 className="w-4 h-4" />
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
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <div className="flex items-center gap-2">
              <span className="text-slate-600 dark:text-slate-300 font-medium">Add Operating Month:</span>
              <select
                value={selectedMonthToAdd}
                onChange={(e) => setSelectedMonthToAdd(parseInt(e.target.value, 10))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-[13px] min-h-[44px]"
              >
                {Array.from({ length: 60 }, (_, i) => i + 1).map((mNum) => (
                  <option key={mNum} value={mNum} disabled={actuals.some((a) => a.month === mNum)}>
                    Month {mNum} {actuals.some((a) => a.month === mNum) ? '(Already entered)' : ''}
                  </option>
                ))}
              </select>
              <button
                onClick={handleAddMonth}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 font-semibold transition-colors min-h-[44px] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Month</span>
              </button>
            </div>

            <div className="text-[13px] text-slate-500">
              Boxes start empty with planned figures shown as reference hints. Leave unentered boxes blank.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
