import React from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult, AssumptionsMetadataMap, RiskResult } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { calculateProfitDrivers } from '../utils/drivers.ts';
import { Printer, X, FileText } from 'lucide-react';

interface DirectorReportModalProps {
  inputs: Inputs;
  result: SimulationResult;
  metadata: AssumptionsMetadataMap;
  scenarioName: string;
  riskData: RiskResult | null;
  onClose: () => void;
}

export const DirectorReportModal: React.FC<DirectorReportModalProps> = ({
  inputs,
  result,
  metadata,
  scenarioName,
  riskData,
  onClose,
}) => {
  const dateStr = new Date().toLocaleDateString('en-MY', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const drivers = calculateProfitDrivers(inputs).slice(0, 5);

  let estimateCount = 0;
  let quoteCount = 0;
  let pilotCount = 0;
  Object.values(metadata).forEach((m) => {
    if (m.source === 'Estimate') estimateCount++;
    else if (m.source === 'Quote received') quoteCount++;
    else if (m.source === 'Pilot result') pilotCount++;
  });
  const totalAssumptions = Object.keys(metadata).length;

  const keptPerVisit = result.unit.contribution - result.payrollPerVisit;
  const m12 = result.months.find((m) => m.m === 12);
  const m12Earnings = m12 ? m12.ftEarnings : 0;

  const test1 = keptPerVisit > 0;
  const test2 = result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0;
  const test3 = result.breakEvenMonth !== null && result.breakEvenMonth <= 36;
  const test4 = result.fundingNeeded <= inputs.funding;
  const test5 = result.npv >= 0;
  const test6 =
    result.kinds.nurse.providerKeeps >= inputs.minNursePay &&
    (inputs.doctorSharePct <= 0 || result.kinds.doctor.providerKeeps >= inputs.minDoctorPay);
  const test7 = inputs.ftSalaried || m12Earnings >= inputs.ftIncome;

  const allTestsPassed = test1 && test2 && test3 && test4 && test5 && test6 && test7;

  let verdict = 'Not viable as set';
  let verdictColor = '#FF6F59';
  if (result.npv >= 0 && allTestsPassed) {
    verdict = 'Viable';
    verdictColor = '#00463C';
  } else if (result.npv >= 0) {
    verdict = 'Viable with fixes';
    verdictColor = '#D97706';
  }

  const y3Breakeven = result.breakEvenVisits[2];
  const y1Breakeven = result.breakEvenVisits[0];

  const months = result.months;
  const minCash = Math.min(0, ...months.map((m) => m.cumulative));
  const maxCash = Math.max(0, ...months.map((m) => m.cumulative));
  const padLeft = 60;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 30;
  const width = 680;
  const height = 180;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const yRange = maxCash - minCash || 1;
  const getY = (val: number) => padTop + plotHeight * (1 - (val - minCash) / yRange);
  const getX = (idx: number) => padLeft + (idx / (months.length - 1)) * plotWidth;
  const zeroY = getY(0);

  const points = months.map((m, idx) => ({ x: getX(idx), y: getY(m.cumulative), m }));
  const lineD =
    points.length > 0
      ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
      : '';

  const handlePrint = () => {
    window.print();
  };

  const milestoneMonths = [3, 6, 12, 24, 36, 60];

  return (
    <div
      id="directors-report-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
    >
      <div className="bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-[95vh] overflow-hidden my-auto">
        {/* Modal Top Bar (Hidden in Print) */}
        <div className="print:hidden flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#E6F5C8]" />
            <div>
              <h3 className="font-heading font-bold text-sm sm:text-base">
                Director’s Strategic Report Preview
              </h3>
              <p className="text-xs text-slate-400">
                Formatted for A4 board presentation (3 pages with full 7-test scorecard and tables).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#00463C] text-white hover:bg-emerald-800 transition-colors shadow-sm min-h-[38px]"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="overflow-y-auto p-4 sm:p-8 bg-white text-slate-900 print:p-0 print:m-0 print:overflow-visible">
          <div id="directors-report-print-root" className="space-y-8 max-w-[760px] mx-auto print:max-w-none text-slate-900">
            {/* PAGE 1: Executive Summary & Cumulative Cash Chart */}
            <div className="page-break space-y-6 pb-6 border-b border-slate-300 print:border-b-0 print:pb-0">
              <div className="flex justify-between items-start border-b-2 border-[#00463C] pb-4">
                <div>
                  <div className="text-xs font-bold tracking-widest uppercase text-[#00463C]">
                    UNICSMED Viability Simulator · Board Memorandum
                  </div>
                  <h1 className="font-heading text-2xl font-black text-slate-900 tracking-tight mt-1">
                    Wound Care On Demand: Viability & Capital Plan
                  </h1>
                  <div className="text-xs text-slate-600 mt-1">
                    Scenario: <span className="font-semibold text-slate-900">{scenarioName}</span> · Generated {dateStr}
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-block px-2.5 py-1 text-xs font-bold uppercase rounded bg-slate-100 text-slate-800 border border-slate-300">
                    Confidential
                  </span>
                  <div className="text-[11px] text-slate-500 font-mono mt-1">Currency: MYR (RM)</div>
                </div>
              </div>

              {/* Verdict Banner */}
              <div
                className="p-4 rounded-xl border flex items-center justify-between gap-4"
                style={{
                  backgroundColor: verdict === 'Viable' ? '#F0FDF4' : verdict === 'Viable with fixes' ? '#FFFBEB' : '#FEF2F2',
                  borderColor: verdict === 'Viable' ? '#BBF7D0' : verdict === 'Viable with fixes' ? '#FDE68A' : '#FECACA',
                }}
              >
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Strategic Verdict
                  </div>
                  <div
                    className="font-heading text-xl font-extrabold mt-0.5"
                    style={{ color: verdictColor }}
                  >
                    {verdict}
                  </div>
                  <p className="text-xs text-slate-700 mt-1">
                    {result.npv < 0
                      ? `Project falls short of the ${inputs.requiredReturnPct}% annual return hurdle benchmark.`
                      : allTestsPassed
                      ? 'The business clears all seven commercial viability tests and achieves positive discounted returns.'
                      : 'Positive 5-year return achieved, but specific operational hurdles require adjustment before launch.'}
                  </p>
                </div>

                <div className="text-right shrink-0 bg-white/80 p-2.5 rounded-lg border border-slate-200 text-xs">
                  <div className="font-bold text-slate-800">{estimateCount} of {totalAssumptions} Assumptions</div>
                  <div className="text-[11px] text-slate-500">are currently Estimates</div>
                  <div className="text-[10px] text-emerald-700 font-medium mt-0.5">
                    {quoteCount} Quotes · {pilotCount} Pilot Results
                  </div>
                </div>
              </div>

              {/* 4 Core Figures Strip */}
              <div className="grid grid-cols-4 gap-3 text-center">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-medium">Visits/Mo to Break Even (Y3)</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {y3Breakeven !== null ? formatNumber(Math.round(y3Breakeven)) : 'Never'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {y1Breakeven !== null ? `${formatNumber(Math.round(y1Breakeven))} in Y1` : 'No Y1 breakeven'}
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-medium">Funding Needed</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatRM(result.fundingNeeded, { compact: true })}
                  </div>
                  <div className={`text-[10px] font-semibold mt-0.5 ${result.fundingNeeded <= inputs.funding ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {result.fundingNeeded <= inputs.funding ? 'Covered by budget' : 'Deficit vs budget'}
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-medium">Kept per Visit</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatRM(keptPerVisit)}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    Bill {formatRM(result.unit.patientPays)}
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-medium">5-Year Net Cash</div>
                  <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${result.fiveYearCash >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {formatRM(result.fiveYearCash, { compact: true })}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {result.paybackMonth ? `Payback M${result.paybackMonth}` : 'No payback in 5y'}
                  </div>
                </div>
              </div>

              {/* Cumulative Cash Flow Chart */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800">Cumulative Cash Trajectory (Pre-Launch to Month 60)</span>
                  <span className="text-slate-500 font-mono">Deepest Dip: {formatRM(result.fundingNeeded, { compact: true })} at M{result.lowestMonth}</span>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36">
                    <line x1={padLeft} y1={zeroY} x2={width - padRight} y2={zeroY} stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
                    <text x={padLeft - 8} y={zeroY + 3} fill="#64748B" fontSize="10" textAnchor="end" fontFamily="monospace">RM0</text>
                    <path d={lineD} fill="none" stroke="#00463C" strokeWidth="2.5" />
                    {points[months.findIndex((m) => m.m === result.lowestMonth)] && (
                      <circle
                        cx={points[months.findIndex((m) => m.m === result.lowestMonth)].x}
                        cy={points[months.findIndex((m) => m.m === result.lowestMonth)].y}
                        r="4"
                        fill="#FF6F59"
                      />
                    )}
                  </svg>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 pt-1 border-t border-slate-200">
                    <span>Pre-Launch</span>
                    <span>Month 12</span>
                    <span>Month 24</span>
                    <span>Month 36</span>
                    <span>Month 48</span>
                    <span>Month 60</span>
                  </div>
                </div>
              </div>

              {/* Capital Sufficiency Callout */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs flex justify-between items-center">
                <div>
                  <span className="font-bold text-slate-900">Committed Capital: </span>
                  <span className="font-mono text-slate-700">{formatRM(inputs.funding)}</span>
                  <span className="text-slate-500 ml-2">| Deepest Cash Requirement: </span>
                  <span className="font-mono text-slate-700">{formatRM(result.fundingNeeded)}</span>
                </div>
                <span className={`font-bold ${result.fundingNeeded <= inputs.funding ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {result.fundingNeeded <= inputs.funding ? 'Fully Covered' : `Shortfall of ${formatRM(result.fundingNeeded - inputs.funding)}`}
                </span>
              </div>
            </div>

            {/* PAGE 2: Seven Tests & Provider Capacity */}
            <div className="page-break space-y-6 pb-6 border-b border-slate-300 print:border-b-0 print:pb-0 pt-4">
              <div className="border-b border-slate-200 pb-2">
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  Seven Viability Tests & Provider Workload Capacity
                </h2>
              </div>

              {/* 7 Viability Tests Table */}
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-2">Viability Test</th>
                    <th className="p-2 text-center w-16">Status</th>
                    <th className="p-2 text-right">Actual Outcome</th>
                    <th className="p-2 text-right">Benchmark Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  <tr>
                    <td className="p-2 font-sans font-medium">1. Each visit makes money</td>
                    <td className={`p-2 text-center font-sans font-bold ${test1 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test1 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">{formatRM(keptPerVisit)} kept/visit</td>
                    <td className="p-2 text-right font-sans text-slate-500">&gt; RM0</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">2. Patient value ≥ 3× marketing</td>
                    <td className={`p-2 text-center font-sans font-bold ${test2 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test2 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.patientValue)} value</td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ 3× {formatRM(inputs.marketingPerPatient)}</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">3. Monthly break-even ≤ 36 mos</td>
                    <td className={`p-2 text-center font-sans font-bold ${test3 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test3 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">
                      {result.breakEvenMonth !== null ? `M${result.breakEvenMonth} (profit M${result.firstProfitMonth})` : 'Never'}
                    </td>
                    <td className="p-2 text-right font-sans text-slate-500">≤ Month 36</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">4. Funding covers deepest point</td>
                    <td className={`p-2 text-center font-sans font-bold ${test4 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test4 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.fundingNeeded)} deficit</td>
                    <td className="p-2 text-right font-sans text-slate-500">≤ {formatRM(inputs.funding)}</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">5. Beats required annual return</td>
                    <td className={`p-2 text-center font-sans font-bold ${test5 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test5 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.npv)}</td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ RM0</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">6. Providers earn enough to stay</td>
                    <td className={`p-2 text-center font-sans font-bold ${test6 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test6 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">
                      Nurse: {formatRM(result.kinds.nurse.providerKeeps)}
                      {inputs.doctorSharePct > 0 ? ` · Doc: ${formatRM(result.kinds.doctor.providerKeeps)}` : ''}
                    </td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ Min expectations</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">7. Full-time earnings realistic by M12</td>
                    <td className={`p-2 text-center font-sans font-bold ${test7 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {test7 ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-2 text-right">
                      {inputs.ftSalaried ? 'Salaried' : `${formatRM(m12Earnings)}/mo in M12`}
                    </td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ {formatRM(inputs.ftIncome)} or salaried</td>
                  </tr>
                </tbody>
              </table>

              {/* Provider Work Table: "Is there enough work for each kind of provider?" */}
              <div className="space-y-2">
                <span className="font-bold text-xs text-slate-800 block">
                  Is there enough work for each kind of provider?
                </span>
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-2">Milestone</th>
                      <th className="p-2 text-right">FT Staff</th>
                      <th className="p-2 text-right">FT Booked %</th>
                      <th className="p-2 text-right">FT Earnings</th>
                      <th className="p-2 text-right">PT Nurses</th>
                      <th className="p-2 text-right">PT Booked %</th>
                      <th className="p-2 text-right">Doctors</th>
                      <th className="p-2 text-right">Doc Booked %</th>
                      <th className="p-2 text-right">Visits Lost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {milestoneMonths.map((mNum) => {
                      const row = result.months.find((m) => m.m === mNum);
                      if (!row) return null;
                      const lost = Math.round(row.lostOfficeHours + row.lostAfterHours + row.lostDoctor);
                      return (
                        <tr key={row.m}>
                          <td className="p-2 font-sans font-medium">Month {row.m}</td>
                          <td className="p-2 text-right">{row.ft.toFixed(1)}</td>
                          <td className="p-2 text-right">{Math.round(row.ftBooked * 100)}%</td>
                          <td className="p-2 text-right">{formatRM(row.ftEarnings)}</td>
                          <td className="p-2 text-right">{row.pt.toFixed(1)}</td>
                          <td className="p-2 text-right">{Math.round(row.ptBooked * 100)}%</td>
                          <td className="p-2 text-right">{row.doctors.toFixed(1)}</td>
                          <td className="p-2 text-right">{Math.round(row.docBooked * 100)}%</td>
                          <td className={`p-2 text-right font-bold ${lost > 0 ? 'text-rose-700' : 'text-slate-400'}`}>
                            {lost > 0 ? lost : '0'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Risk Odds Summary */}
              {riskData && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                  <div>
                    <span className="font-bold text-slate-800">Monte Carlo Simulation (2,000 runs): </span>
                    <span className="font-semibold text-emerald-800">{riskData.positiveChanceText}</span>
                  </div>
                  <div className="font-mono text-slate-600">
                    Median: <strong>{formatRM(riskData.median, { compact: true })}</strong> · P10: {formatRM(riskData.p10, { compact: true })}
                  </div>
                </div>
              )}
            </div>

            {/* PAGE 3: Five-Year Result P&L & Statutory Legal Factors */}
            <div className="page-break space-y-6 pt-4">
              <div className="border-b border-slate-200 pb-2">
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  Five-Year Result & Statutory Considerations
                </h2>
              </div>

              {/* Five-Year P&L Table */}
              <div className="space-y-2">
                <span className="font-bold text-xs text-slate-800 block">Five-Year Result Before Tax (RM)</span>
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-2">Financial Metric</th>
                      <th className="p-2 text-right">Year 1</th>
                      <th className="p-2 text-right">Year 2</th>
                      <th className="p-2 text-right">Year 3</th>
                      <th className="p-2 text-right">Year 4</th>
                      <th className="p-2 text-right">Year 5</th>
                      <th className="p-2 text-right font-bold">5-Yr Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                    {[
                      { label: 'Paid by patients', key: 'billings' as const },
                      { label: 'UNICSMED income', key: 'income' as const },
                      { label: 'Visit costs', key: 'visitCosts' as const },
                      { label: 'Marketing & onboarding', key: 'marketing' as const },
                      ...(inputs.ftSalaried ? [{ label: 'FT provider salaries', key: 'ftPayroll' as const }] : []),
                      { label: 'Core team & extra staff', key: 'team' as const },
                      { label: 'Office', key: 'office' as const },
                      { label: 'Hosting & software', key: 'hosting' as const },
                      { label: 'Insurance, accounting, pentest', key: 'other' as const },
                      { label: 'One-off launch & office', key: 'oneOff' as const },
                      { label: 'Result before tax', key: 'net' as const, isTotal: true },
                    ].map((row) => {
                      const sumY = (y: number) =>
                        result.months
                          .filter((m) => m.m > 12 * (y - 1) && m.m <= 12 * y)
                          .reduce((a, m) => a + m[row.key], 0);
                      const totalAll = result.months.reduce((a, m) => a + m[row.key], 0);

                      return (
                        <tr key={row.label} className={row.isTotal ? 'bg-slate-100 font-bold' : ''}>
                          <td className="p-1.5 font-sans font-medium text-slate-900">{row.label}</td>
                          <td className="p-1.5 text-right">{formatRM(sumY(1))}</td>
                          <td className="p-1.5 text-right">{formatRM(sumY(2))}</td>
                          <td className="p-1.5 text-right">{formatRM(sumY(3))}</td>
                          <td className="p-1.5 text-right">{formatRM(sumY(4))}</td>
                          <td className="p-1.5 text-right">{formatRM(sumY(5))}</td>
                          <td className={`p-1.5 text-right font-bold ${row.isTotal ? (totalAll >= 0 ? 'text-emerald-700' : 'text-rose-700') : ''}`}>
                            {formatRM(totalAll)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* What Numbers Cannot Settle (Statutory & Operational Points) */}
              <div className="space-y-2">
                <span className="font-bold text-xs text-slate-800 block">
                  Critical Statutory, Operational & Regulatory Considerations
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">Founder Rota & Dispatch (Y1–2)</span>
                    <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                      Founders manage customer support, bookings, nurse dispatch, and emergency escalation until first hire joins (M25).
                    </p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">Dual Practice Permission</span>
                    <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                      Providers working in government or private hospital employment require written employer consent under statutory circulars.
                    </p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">Cloud Health Records PDPA</span>
                    <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                      Records stored in Render or Cloudflare must comply with Malaysian health data protection laws, including cross-border consent.
                    </p>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">Act 586 Platform Licensing</span>
                    <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">
                      MOH determination whether home clinical dispatch constitutes direct private healthcare provision under Act 586.
                    </p>
                  </div>
                </div>
              </div>

              {/* Sign-off Block */}
              <div className="pt-4 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs text-slate-600">
                <div>
                  <div className="h-8 border-b border-slate-400" />
                  <div className="mt-1 font-semibold text-slate-800">Managing Director / Project Sponsor</div>
                  <div className="text-[11px] text-slate-500">UNICSMED Healthcare Berhad</div>
                </div>
                <div>
                  <div className="h-8 border-b border-slate-400" />
                  <div className="mt-1 font-semibold text-slate-800">Chief Clinical & Financial Officer</div>
                  <div className="text-[11px] text-slate-500">UNICSMED Healthcare Berhad</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
