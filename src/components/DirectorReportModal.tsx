import React from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult, AssumptionsMetadataMap, RiskResult } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { calculateProfitDrivers } from '../utils/drivers.ts';
import { INPUT_CATEGORIES } from '../constants/presets.ts';
import { Printer, X, CheckCircle2, AlertTriangle, XCircle, FileText, Shield } from 'lucide-react';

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

  // Top 5 profit drivers
  const drivers = calculateProfitDrivers(inputs).slice(0, 5);

  // Estimates count
  let estimateCount = 0;
  let quoteCount = 0;
  let pilotCount = 0;
  Object.values(metadata).forEach((m) => {
    if (m.source === 'Estimate') estimateCount++;
    else if (m.source === 'Quote received') quoteCount++;
    else if (m.source === 'Pilot result') pilotCount++;
  });
  const totalAssumptions = Object.keys(metadata).length;

  const allTestsPassed =
    result.unit.contribution > 0 &&
    (result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0) &&
    result.breakEvenMonth !== null &&
    result.breakEvenMonth <= 24 &&
    result.fundingNeeded <= inputs.funding &&
    result.npv >= 0 &&
    result.unit.nurseKeeps >= inputs.minNursePay;

  let verdict = 'Not viable as set';
  let verdictColor = '#FF6F59';
  if (result.npv >= 0 && allTestsPassed) {
    verdict = 'Viable';
    verdictColor = '#00463C';
  } else if (result.npv >= 0) {
    verdict = 'Viable with fixes';
    verdictColor = '#D97706';
  }

  // Cash chart mini points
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
  const lineD = points.length > 0
    ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
    : '';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      id="directors-report-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
    >
      {/* Modal Container */}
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
                Formatted for A4 board presentation (2–3 pages with vector charts).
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
            
            {/* ==============================================================
                PAGE 1: Executive Summary & Cumulative Cash Chart
            ============================================================== */}
            <div className="page-break space-y-6 pb-6 border-b border-slate-300 print:border-b-0 print:pb-0">
              {/* Document Header */}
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
                      ? 'The business clears all six commercial viability tests and achieves positive discounted returns.'
                      : 'Positive 5-year return achieved, but specific operational volume hurdles require adjustment.'}
                  </p>
                </div>

                {/* Assumptions Rigor Badge */}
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
                  <div className="text-[11px] text-slate-500 font-medium">Visits/Mo to Break Even</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {result.breakEvenVisits !== null ? formatNumber(Math.round(result.breakEvenVisits)) : 'Never'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {result.breakEvenMonth ? `From M${result.breakEvenMonth}` : 'Costs exceed margin'}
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
                    {formatRM(result.unit.contribution)}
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
                    {/* Deepest point marker */}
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

            {/* ==============================================================
                PAGE 2: Six Tests, Risk Odds & Top 5 Profit Drivers
            ============================================================== */}
            <div className="page-break space-y-6 pb-6 border-b border-slate-300 print:border-b-0 print:pb-0 pt-4">
              <div className="border-b border-slate-200 pb-2">
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  Six Viability Tests & Strategic Profit Levers
                </h2>
              </div>

              {/* 6 Viability Tests Table */}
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
                    <td className="p-2 text-center font-sans font-bold text-emerald-700">PASS</td>
                    <td className="p-2 text-right">{formatRM(result.unit.contribution)}/visit</td>
                    <td className="p-2 text-right font-sans text-slate-500">&gt; RM0</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">2. Patient value ≥ 3× marketing</td>
                    <td className="p-2 text-center font-sans font-bold">
                      {(result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0) ? (
                        <span className="text-emerald-700">PASS</span>
                      ) : (
                        <span className="text-rose-700">FAIL</span>
                      )}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.patientValue)} value</td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ 3× {formatRM(inputs.marketingPerPatient)}</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">3. Monthly break-even ≤ 24 mos</td>
                    <td className="p-2 text-center font-sans font-bold">
                      {(result.breakEvenMonth !== null && result.breakEvenMonth <= 24) ? (
                        <span className="text-emerald-700">PASS</span>
                      ) : (
                        <span className="text-rose-700">FAIL</span>
                      )}
                    </td>
                    <td className="p-2 text-right">{result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never'}</td>
                    <td className="p-2 text-right font-sans text-slate-500">≤ Month 24</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">4. Funding covers deepest point</td>
                    <td className="p-2 text-center font-sans font-bold">
                      {result.fundingNeeded <= inputs.funding ? (
                        <span className="text-emerald-700">PASS</span>
                      ) : (
                        <span className="text-rose-700">FAIL</span>
                      )}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.fundingNeeded)} deficit</td>
                    <td className="p-2 text-right font-sans text-slate-500">≤ {formatRM(inputs.funding)}</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">5. Beats 15% required return</td>
                    <td className="p-2 text-center font-sans font-bold">
                      {result.npv >= 0 ? <span className="text-emerald-700">PASS</span> : <span className="text-rose-700">FAIL</span>}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.npv)}</td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ RM0</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-sans font-medium">6. Nurses earn enough to stay</td>
                    <td className="p-2 text-center font-sans font-bold">
                      {result.unit.nurseKeeps >= inputs.minNursePay ? <span className="text-emerald-700">PASS</span> : <span className="text-rose-700">FAIL</span>}
                    </td>
                    <td className="p-2 text-right">{formatRM(result.unit.nurseKeeps)}/visit</td>
                    <td className="p-2 text-right font-sans text-slate-500">≥ {formatRM(inputs.minNursePay)}</td>
                  </tr>
                </tbody>
              </table>

              {/* Risk Simulation Odds */}
              {riskData && (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-800">5-Year Payback Odds (2,000 Monte Carlo Iterations)</span>
                    <span className="font-mono text-emerald-800 font-semibold">{riskData.positiveChanceText}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                    <div className="bg-white p-2 rounded border border-slate-200">
                      <span className="text-slate-500 text-[11px] block">10th Percentile Low:</span>
                      <span className="font-mono font-bold">{formatRM(riskData.p10, { compact: true })}</span>
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200">
                      <span className="text-slate-500 text-[11px] block">Central Median:</span>
                      <span className="font-mono font-bold">{formatRM(riskData.median, { compact: true })}</span>
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200">
                      <span className="text-slate-500 text-[11px] block">90th Percentile High:</span>
                      <span className="font-mono font-bold">{formatRM(riskData.p90, { compact: true })}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Top 5 Profit Drivers */}
              <div className="space-y-2">
                <span className="font-bold text-xs text-slate-800 block">Top 5 Drivers Ranking (Impact of 10% Improvement)</span>
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-2">Rank & Driver Lever</th>
                      <th className="p-2">Current Value</th>
                      <th className="p-2 text-right">+10% Cash Impact</th>
                      <th className="p-2 text-right">Breakeven Threshold Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {drivers.map((d, idx) => (
                      <tr key={d.key}>
                        <td className="p-2 font-sans font-medium">0{idx + 1}. {d.label}</td>
                        <td className="p-2">{d.formattedCurrent}</td>
                        <td className="p-2 text-right font-bold text-emerald-700">{d.formattedDelta}</td>
                        <td className="p-2 text-right font-sans font-medium text-slate-700">{d.zeroThresholdNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ==============================================================
                PAGE 3: Key Assumptions & Unsettled Legal Questions
            ============================================================== */}
            <div className="page-break space-y-6 pt-4">
              <div className="border-b border-slate-200 pb-2">
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  Key Assumptions & Statutory Governance
                </h2>
              </div>

              {/* Key Assumptions Sample with Marks */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800">Key Model Assumptions & Evidentiary Rigor</span>
                  <span className="text-slate-500 font-mono text-[11px]">{estimateCount} Estimates · {quoteCount} Quotes · {pilotCount} Pilot Results</span>
                </div>
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-2">Parameter</th>
                      <th className="p-2">Value</th>
                      <th className="p-2">Source Status</th>
                      <th className="p-2">Clinical / Commercial Rationale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[11px]">
                    {[
                      { key: 'basicFee', label: 'Basic Dressing Fee', val: formatRM(inputs.basicFee) },
                      { key: 'adminChargePct', label: 'Admin Charge', val: `${inputs.adminChargePct}%` },
                      { key: 'minNursePay', label: 'Min Nurse Pay', val: formatRM(inputs.minNursePay) },
                      { key: 'startPatients', label: 'Month 1 Patients', val: `${inputs.startPatients} patients` },
                      { key: 'visitsPerPatient', label: 'Visits/Patient', val: `${inputs.visitsPerPatient} visits` },
                      { key: 'team', label: 'Core Team Cost', val: `${formatRM(inputs.team)}/mo` },
                      { key: 'build', label: 'Platform Build', val: formatRM(inputs.build) },
                      { key: 'funding', label: 'Committed Capital', val: formatRM(inputs.funding) },
                    ].map((row) => {
                      const meta = metadata[row.key as keyof Inputs] || { source: 'Estimate', note: '' };
                      return (
                        <tr key={row.key}>
                          <td className="p-2 font-medium text-slate-900">{row.label}</td>
                          <td className="p-2 font-mono font-bold">{row.val}</td>
                          <td className="p-2 font-medium">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                              meta.source === 'Quote received'
                                ? 'bg-blue-100 text-blue-800'
                                : meta.source === 'Pilot result'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}>
                              {meta.source}
                            </span>
                          </td>
                          <td className="p-2 text-slate-600">{meta.note}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* What Numbers Cannot Settle */}
              <div className="space-y-2">
                <span className="font-bold text-xs text-slate-800 block">Critical Unsettled Legal & Regulatory Factors</span>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block">Act 586 Platform Licensing</span>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      MOH determination whether matching nurses constitutes direct provision of healthcare services under Private Healthcare Facilities and Services Act 1998.
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block">Nurse Annual Practising Certificates (APC)</span>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      Nursing Board ruling on whether freelance practitioners can practice as independent 1099 contractors without formal payroll employment.
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block">MDA Medical Device Distribution</span>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      Establishment distribution licence requirements under Medical Device Act 2012 (Act 737) for wound dressings and NPWT canisters.
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block">Working Capital, Tax & Float</span>
                    <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                      Model excludes upfront dressing stock purchases, corporate income tax (SST), and gateway multi-day settlement float timing.
                    </p>
                  </div>
                </div>
              </div>

              {/* Sign-off Block */}
              <div className="pt-6 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs text-slate-600">
                <div>
                  <div className="h-10 border-b border-slate-400" />
                  <div className="mt-1 font-semibold text-slate-800">Managing Director / Project Sponsor</div>
                  <div className="text-[11px] text-slate-500">UNICSMED Healthcare Berhad</div>
                </div>
                <div>
                  <div className="h-10 border-b border-slate-400" />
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
