import React from 'react';
import { createPortal } from 'react-dom';
import { Inputs } from '../engine.ts';
import { SimulationResult, AssumptionsMetadataMap, RiskResult } from '../types.ts';
import { formatRM, formatNumber, calculateChartTicks } from '../utils/format.ts';
import { checkViabilityTests } from '../utils/viability.ts';
import { Printer, X, FileText } from 'lucide-react';

interface DirectorReportModalProps {
  inputs: Inputs;
  result: SimulationResult;
  metadata: AssumptionsMetadataMap;
  scenarioName: string;
  riskData: RiskResult | null;
  uncertaintyLabel?: string;
  onClose: () => void;
}

export const DirectorReportModal: React.FC<DirectorReportModalProps> = ({
  inputs,
  result,
  metadata,
  scenarioName,
  riskData,
  uncertaintyLabel = 'Informed estimates',
  onClose,
}) => {
  const dateStr = new Date().toLocaleDateString('en-MY', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  let estimateCount = 0;
  let quoteCount = 0;
  let pilotCount = 0;
  Object.values(metadata).forEach((m) => {
    if (m?.source === 'Estimate') estimateCount++;
    else if (m?.source === 'Quote received') quoteCount++;
    else if (m?.source === 'Pilot result') pilotCount++;
  });
  const totalAssumptions = Object.keys(metadata).length;

  const keptPerVisit = result.keptPerVisit;
  const m12 = result.months.find((m) => m.m === 12);
  const m12Earnings = m12 ? m12.ftEarnings : 0;

  const { allTests, allPassed, verdict } = checkViabilityTests(inputs, result);

  let verdictColor = '#B3341F';
  if (verdict === 'Viable') {
    verdictColor = '#112D4E';
  } else if (verdict === 'Viable with fixes') {
    verdictColor = '#D97706';
  }

  const y3Breakeven = result.breakEvenVisits[2];
  const y1Breakeven = result.breakEvenVisits[0];

  const months = result.months;
  const minCash = Math.min(0, ...months.map((m) => m.cumulative));
  const maxCash = Math.max(0, ...months.map((m) => m.cumulative));
  const padLeft = 68;
  const padRight = 24;
  const padTop = 18;
  const padBottom = 34;
  const width = 680;
  const height = 180;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const yRange = maxCash - minCash || 1;
  const getY = (val: number) => padTop + plotHeight * (1 - (val - minCash) / yRange);
  const getX = (idx: number) => padLeft + (idx / Math.max(1, months.length - 1)) * plotWidth;

  const chartTicks = calculateChartTicks(minCash, maxCash, 5);

  const points = months.map((m, idx) => ({ x: getX(idx), y: getY(m.cumulative), m }));
  const lineD =
    points.length > 0
      ? `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} ` +
        points.slice(1).map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
      : '';

  const lowestIdx = months.findIndex((m) => m.m === result.lowestMonth);
  const lowestPt = points[lowestIdx >= 0 ? lowestIdx : 0];

  const handlePrint = () => {
    window.print();
  };

  const milestoneMonths = [3, 6, 12, 24, 36, 60];

  // Key Assumptions list with updated labels and multi-tier / multi-year values (Prompt 9 Item 3)
  const keyAssumptionsList = [
    { key: 'basicFee' as keyof Inputs, name: 'Basic visit fee', val: formatRM(inputs.basicFee) },
    { key: 'advancedFee' as keyof Inputs, name: 'Advanced visit fee', val: formatRM(inputs.advancedFee) },
    { key: 'doctorFee' as keyof Inputs, name: 'Doctor visit fee', val: formatRM(inputs.doctorFee) },
    { key: 'adminChargePct' as keyof Inputs, name: 'Admin charge, share of booking fee', val: `${inputs.adminChargePct}%` },
    { key: 'bookingFee' as keyof Inputs, name: 'Platform booking fee', val: formatRM(inputs.bookingFee) },
    { key: 'subscription' as keyof Inputs, name: 'Monthly subscription per provider', val: formatRM(inputs.subscription) },
    { key: 'visitsPerPatient' as keyof Inputs, name: 'Average visits per patient', val: `${inputs.visitsPerPatient} visits` },
    { key: 'patientCost' as keyof Inputs, name: 'Cost per new patient', val: formatRM(inputs.patientCost) },
    {
      key: 'patientBudgetY1' as keyof Inputs,
      name: 'Patient marketing budget (Years 1 to 5)',
      val: `Y1: ${formatRM(inputs.patientBudgetY1)} · Y2: ${formatRM(inputs.patientBudgetY2)} · Y3: ${formatRM(inputs.patientBudgetY3)} · Y4: ${formatRM(inputs.patientBudgetY4)} · Y5: ${formatRM(inputs.patientBudgetY5)}`,
    },
    { key: 'nurseCost' as keyof Inputs, name: 'Cost per new nurse', val: formatRM(inputs.nurseCost) },
    {
      key: 'tier1Pay' as keyof Inputs,
      name: `Partner commission a month, ${inputs.commissionPerSubscriber ? 'per subscriber' : 'per tier'}`,
      val: `From ${inputs.tier1From}: RM${inputs.tier1Pay} · from ${inputs.tier2From}: RM${inputs.tier2Pay} · from ${inputs.tier3From}: RM${inputs.tier3Pay}`,
    },
    { key: 'teamY1' as keyof Inputs, name: 'Core team pay (Year 1)', val: formatRM(inputs.teamY1) },
    { key: 'build' as keyof Inputs, name: 'Build and integration', val: formatRM(inputs.build) },
    { key: 'funding' as keyof Inputs, name: 'Committed funding budget', val: formatRM(inputs.funding) },
  ];

  const axisMilestones = [
    { label: 'Pre-Launch', idx: 0, anchor: 'start' as const },
    { label: 'Month 12', idx: months.findIndex((m) => m.m === 12), anchor: 'middle' as const },
    { label: 'Month 24', idx: months.findIndex((m) => m.m === 24), anchor: 'middle' as const },
    { label: 'Month 36', idx: months.findIndex((m) => m.m === 36), anchor: 'middle' as const },
    { label: 'Month 48', idx: months.findIndex((m) => m.m === 48), anchor: 'middle' as const },
    { label: 'Month 60', idx: months.findIndex((m) => m.m === 60), anchor: 'end' as const },
  ].filter((item) => item.idx >= 0);

  // Render via createPortal directly into document.body to ensure it is outside #root (Prompt 9 Item 1)
  return createPortal(
    <div
      id="directors-report-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
    >
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 10mm;
          }
          body, html {
            background: #ffffff !important;
            color: #000000 !important;
          }
          body > *:not(#directors-report-modal) {
            display: none !important;
          }
          #directors-report-modal {
            position: static !important;
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            max-height: none !important;
            width: 100% !important;
            display: block !important;
          }
          .report-modal-inner {
            max-height: none !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            background: transparent !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .page-break {
            page-break-after: always;
            break-after: page;
          }
          .page-break:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .avoid-break {
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }
      `}</style>

      <div className="report-modal-inner bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-[95vh] overflow-hidden my-auto">
        {/* Modal Top Bar (Hidden in Print) */}
        <div className="print:hidden flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#DBE2EF]" />
            <div>
              <h3 className="font-heading font-bold text-sm sm:text-base">
                Board Strategic Report Preview
              </h3>
              <p className="text-xs text-slate-400">
                Formatted for clean 3-page A4 printing with full 8-test scorecard, legal considerations, key assumptions, and 5-year result.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 transition-colors shadow-sm min-h-[44px] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Close report modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="overflow-y-auto p-4 sm:p-8 bg-white text-slate-900 print:p-0 print:m-0 print:overflow-visible">
          <div id="directors-report-print-root" className="space-y-6 max-w-[760px] mx-auto print:max-w-none text-slate-900">
            {/* =========================================================================
                PAGE 1: Executive Summary, Odds, Core Figures & Cumulative Cash Trajectory
               ========================================================================= */}
            <div className="page-break space-y-5 pb-6 border-b border-slate-300 print:border-b-0 print:pb-0">
              <div className="flex justify-between items-start border-b-2 border-[#112D4E] pb-3">
                <div>
                  <div className="text-xs font-bold tracking-widest uppercase text-[#112D4E]">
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

              {/* Verdict Banner with Payback Odds side-by-side (Prompt 9 Item 3) */}
              <div
                className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                  backgroundColor: verdict === 'Viable' ? '#DBE2EF' : verdict === 'Viable with fixes' ? '#FFFBEB' : '#FEF2F2',
                  borderColor: verdict === 'Viable' ? '#3F72AF' : verdict === 'Viable with fixes' ? '#FDE68A' : '#FECACA',
                }}
              >
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Commercial Verdict & 5-Year Capital Payback Odds
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3 mt-1">
                    <span
                      className="font-heading text-2xl font-black"
                      style={{ color: verdictColor }}
                    >
                      {verdict}
                    </span>
                    <span className="text-xs font-bold text-[#112D4E] bg-white/90 px-2.5 py-1 rounded-md border border-[#3F72AF]/40 shadow-xs">
                      {riskData ? riskData.positiveChanceText : 'Calculating payback odds...'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1.5 leading-snug">
                    {result.npv < 0
                      ? `Project falls short of the ${inputs.requiredReturnPct}% annual required return benchmark.`
                      : allPassed
                      ? 'The business clears all eight commercial viability tests and achieves positive 5-year return on capital.'
                      : 'Positive 5-year return achieved, but specific operational checkpoints require adjustment before launch.'}
                  </p>
                </div>

                <div className="text-right shrink-0 bg-white/90 p-2.5 rounded-lg border border-slate-200 text-xs self-start sm:self-auto">
                  <div className="font-bold text-slate-800">{estimateCount} of {totalAssumptions} Assumptions</div>
                  <div className="text-[11px] text-slate-500">are currently Estimates</div>
                  <div className="text-[10px] text-[#112D4E] font-medium mt-0.5">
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
                  <div className={`text-[10px] font-semibold mt-0.5 ${result.fundingNeeded <= inputs.funding ? 'text-[#112D4E]' : 'text-[#B3341F]'}`}>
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
                  <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${result.fiveYearCash >= 0 ? 'text-[#112D4E]' : 'text-[#B3341F]'}`}>
                    {formatRM(result.fiveYearCash, { compact: true })}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {result.paybackMonth ? `Payback M${result.paybackMonth}` : 'No payback in 5y'}
                  </div>
                </div>
              </div>

              {/* Cumulative Cash Flow Chart with dynamic ticks and exact SVG positions */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800">Cumulative Cash Trajectory (Pre-Launch to Month 60)</span>
                  <span className="text-slate-500 font-mono">Deepest Dip: {formatRM(result.fundingNeeded, { compact: true })} at M{result.lowestMonth}</span>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36">
                    {/* Dynamic gridlines from calculateChartTicks */}
                    {chartTicks.map((tick) => {
                      const y = getY(tick);
                      const isZero = tick === 0;
                      return (
                        <g key={tick}>
                          <line
                            x1={padLeft}
                            y1={y}
                            x2={width - padRight}
                            y2={y}
                            stroke={isZero ? '#64748B' : '#E2E8F0'}
                            strokeWidth={isZero ? '1.5' : '1'}
                            strokeDasharray={isZero ? 'none' : '3 3'}
                          />
                          <text
                            x={padLeft - 6}
                            y={y + 3}
                            fill={isZero ? '#1E293B' : '#64748B'}
                            fontSize="9"
                            textAnchor="end"
                            fontFamily="monospace"
                            fontWeight={isZero ? '600' : '400'}
                          >
                            {formatRM(tick, { compact: true })}
                          </text>
                        </g>
                      );
                    })}

                    {/* Cash trajectory curve */}
                    <path d={lineD} fill="none" stroke="#112D4E" strokeWidth="2.5" />

                    {/* Deepest point indicator */}
                    {lowestPt && (
                      <g>
                        <circle cx={lowestPt.x} cy={lowestPt.y} r="4.5" fill="#FF6F59" stroke="#ffffff" strokeWidth="1.5" />
                        <text
                          x={lowestPt.x}
                          y={Math.min(height - padBottom - 8, lowestPt.y + 14)}
                          fill="#B3341F"
                          fontSize="9"
                          fontWeight="600"
                          textAnchor="middle"
                          fontFamily="sans-serif"
                        >
                          Deepest: M{result.lowestMonth}
                        </text>
                      </g>
                    )}

                    {/* Exact SVG month labels */}
                    {axisMilestones.map((milestone) => {
                      const pt = points[milestone.idx];
                      if (!pt) return null;
                      return (
                        <text
                          key={milestone.label}
                          x={pt.x}
                          y={height - 10}
                          fill="#64748B"
                          fontSize="9"
                          fontFamily="monospace"
                          textAnchor={milestone.anchor}
                        >
                          {milestone.label}
                        </text>
                      );
                    })}
                  </svg>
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
                <span className={`font-bold ${result.fundingNeeded <= inputs.funding ? 'text-[#112D4E]' : 'text-[#B3341F]'}`}>
                  {result.fundingNeeded <= inputs.funding ? 'Fully Covered' : `Shortfall of ${formatRM(result.fundingNeeded - inputs.funding)}`}
                </span>
              </div>
            </div>

            {/* =========================================================================
                PAGE 2: Eight Commercial Tests, Provider Workload & Critical Legal Questions
               ========================================================================= */}
            <div className="page-break space-y-4 pb-6 border-b border-slate-300 print:border-b-0 print:pb-0 pt-2">
              <div className="border-b border-slate-200 pb-2 flex justify-between items-center">
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  Eight Commercial Tests, Capacity & Legal Considerations
                </h2>
                <span className="text-xs text-slate-500">Page 2 of 3</span>
              </div>

              {/* 8 Commercial Viability Tests Table (No "and clinical" per Prompt 9 Item 3) */}
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-1.5">Commercial Viability Test</th>
                    <th className="p-1.5 text-center w-16">Status</th>
                    <th className="p-1.5 text-right">Actual Outcome</th>
                    <th className="p-1.5 text-right">Benchmark Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                  <tr>
                    <td className="p-1.5 font-sans font-medium">1. Each visit makes money</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[0].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[0].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">{formatRM(keptPerVisit)} kept/visit</td>
                    <td className="p-1.5 text-right font-sans text-slate-500">&gt; RM0</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">2. Patient value ≥ 3× conversion cost</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[1].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[1].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">{formatRM(result.patientValue)} value</td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≥ 3× {formatRM(inputs.patientCost)}</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">3. Monthly break-even ≤ 36 mos</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[2].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[2].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">
                      {result.breakEvenMonth !== null ? `M${result.breakEvenMonth} (profit M${result.firstProfitMonth})` : 'Never'}
                    </td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≤ Month 36</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">4. Funding covers deepest point</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[3].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[3].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">{formatRM(result.fundingNeeded)} deficit</td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≤ {formatRM(inputs.funding)}</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">5. Beats required annual return</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[4].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[4].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">{formatRM(result.npv)}</td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≥ RM0</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">6. Providers earn enough to stay</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[5].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[5].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">
                      Nurse: {formatRM(result.kinds.nurse.providerKeeps)}
                      {inputs.doctorSharePct > 0 ? ` · Doc: ${formatRM(result.kinds.doctor.providerKeeps)}` : ''}
                    </td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≥ Min expectations</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">7. Full-time earnings realistic by M12</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[6].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[6].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">
                      {formatRM(m12Earnings)}/mo in M12
                    </td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≥ {formatRM(inputs.ftIncome)}</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">8. Enough providers for patients</td>
                    <td className={`p-1.5 text-center font-sans font-bold ${allTests[7].passed ? 'text-[#3F72AF]' : 'text-[#B3341F]'}`}>
                      {allTests[7].passed ? 'PASS' : 'FAIL'}
                    </td>
                    <td className="p-1.5 text-right">{result.lostPct.toFixed(1)}% visits lost</td>
                    <td className="p-1.5 text-right font-sans text-slate-500">≤ 5.0%</td>
                  </tr>
                </tbody>
              </table>

              {/* Provider Workload Capacity Table */}
              <div className="space-y-1">
                <span className="font-bold text-xs text-slate-800 block">
                  Provider Workload & Capacity Utilization
                </span>
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-1.5">Milestone</th>
                      <th className="p-1.5 text-right">FT Staff</th>
                      <th className="p-1.5 text-right">FT Booked</th>
                      <th className="p-1.5 text-right">FT Earnings</th>
                      <th className="p-1.5 text-right">PT Nurses</th>
                      <th className="p-1.5 text-right">PT Booked</th>
                      <th className="p-1.5 text-right">Doctors</th>
                      <th className="p-1.5 text-right">Doc Booked</th>
                      <th className="p-1.5 text-right">Visits Lost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                    {milestoneMonths.map((mNum) => {
                      const row = result.months.find((m) => m.m === mNum);
                      if (!row) return null;
                      const lost = Math.round(row.lostOfficeHours + row.lostAfterHours + row.lostDoctor);
                      return (
                        <tr key={row.m}>
                          <td className="p-1.5 font-sans font-medium">Month {row.m}</td>
                          <td className="p-1.5 text-right">{row.ft.toFixed(1)}</td>
                          <td className="p-1.5 text-right">{Math.round(row.ftBooked * 100)}%</td>
                          <td className="p-1.5 text-right">{formatRM(row.ftEarnings)}</td>
                          <td className="p-1.5 text-right">{row.pt.toFixed(1)}</td>
                          <td className="p-1.5 text-right">{Math.round(row.ptBooked * 100)}%</td>
                          <td className="p-1.5 text-right">{row.doctors.toFixed(1)}</td>
                          <td className="p-1.5 text-right">{Math.round(row.docBooked * 100)}%</td>
                          <td className={`p-1.5 text-right font-bold ${lost > 0 ? 'text-[#B3341F]' : 'text-slate-400'}`}>
                            {lost > 0 ? lost : '0'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Critical Legal Questions & Statutory Framework (Moved to Page 2 per Prompt 9 Item 1 & 2) */}
              <div className="space-y-1.5 pt-1">
                <span className="font-bold text-xs text-slate-800 block">
                  Critical Statutory, Operational & Regulatory Questions
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Legal Question 1: Act 586 Licence */}
                  <div className="p-2 bg-amber-50/80 rounded-lg border border-amber-300">
                    <span className="font-bold text-amber-950 block text-[11px]">
                      1. Act 586 Private Healthcare Facility / Service Licence
                    </span>
                    <p className="text-[10.5px] text-amber-900 mt-0.5 leading-snug">
                      Legal counsel must determine whether UNICSMED’s mobile coordination, triage, and home wound care require a licence under the Private Healthcare Facilities and Services Act 1998 (Act 586).
                    </p>
                  </div>

                  {/* Legal Question 2: Freelance Nurse APC vs Direct Employment */}
                  <div className="p-2 bg-amber-50/80 rounded-lg border border-amber-300">
                    <span className="font-bold text-amber-950 block text-[11px]">
                      2. Nurse Practising Certificate (APC) & Freelance Status
                    </span>
                    <p className="text-[10.5px] text-amber-900 mt-0.5 leading-snug">
                      Confirm whether independent contractor nurses can maintain a valid Annual Practising Certificate (APC) without an institutional hospital sponsor, or whether UNICSMED must formally employ them.
                    </p>
                  </div>

                  {/* Legal Question 3: Private Employment Agency Licence */}
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">
                      3. Private Employment Agency Licence
                    </span>
                    <p className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
                      Lawyer must confirm whether paying commissions to affiliate partners for nurse recruitment requires a private employment agency licence under the Private Employment Agencies Act 1981.
                    </p>
                  </div>

                  {/* Operational Question 4: Founder Dispatch & Rota */}
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">
                      4. Founder Rota & Dispatch (Y1–2)
                    </span>
                    <p className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
                      Founders handle bookings, patient intake, nurse dispatch, and emergency triage until dedicated full-time support joins at month 25.
                    </p>
                  </div>

                  {/* Legal Question 5: Dual Practice Permission */}
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">
                      5. Dual Practice Permission
                    </span>
                    <p className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
                      Healthcare providers with primary public or private hospital appointments may require written employer permission before undertaking home visits on UNICSMED.
                    </p>
                  </div>

                  {/* Legal Question 6: Overseas Cloud Health Records PDPA */}
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 block text-[11px]">
                      6. Cloud Health Records & PDPA Compliance
                    </span>
                    <p className="text-[10.5px] text-slate-600 mt-0.5 leading-snug">
                      Counsel must confirm requirements under the Personal Data Protection Act 2010 when clinical visit records and wound photography are stored in overseas cloud services.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* =========================================================================
                PAGE 3: Key Assumptions & Five-Year Result (with Before Launch Column)
               ========================================================================= */}
            <div className="page-break space-y-4 pt-2">
              <div className="border-b border-slate-200 pb-2 flex justify-between items-center">
                <h2 className="font-heading text-lg font-bold text-slate-900">
                  Key Assumptions & Five-Year Financial Trajectory
                </h2>
                <span className="text-xs text-slate-500">Page 3 of 3</span>
              </div>

              {/* Key Assumptions Table (Prompt 9 Item 3: all 3 tiers & all 5 patient budgets) */}
              <div className="space-y-1.5">
                <span className="font-bold text-xs text-slate-800 block">
                  Key Strategic Assumptions, Sources & Rationale
                </span>
                <table className="table-fixed w-full text-left text-xs border border-slate-200">
                  <colgroup>
                    <col style={{ width: '25%' }} />
                    <col style={{ width: '27%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '37%' }} />
                  </colgroup>
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-1.5 py-[3px]">Assumption</th>
                      <th className="px-1.5 py-[3px] text-right">Value</th>
                      <th className="px-1.5 py-[3px] text-center w-24">Source</th>
                      <th className="px-1.5 py-[3px]">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-[11px]">
                    {keyAssumptionsList.map((item) => {
                      const meta = metadata[item.key] || { source: 'Estimate', note: 'Standard commercial baseline' };
                      return (
                        <tr key={item.key}>
                          <td className="px-1.5 py-[3px] font-medium text-slate-900">{item.name}</td>
                          <td className="px-1.5 py-[3px] text-right font-mono font-bold text-slate-800">{item.val}</td>
                          <td className="px-1.5 py-[3px] text-center">
                            <span
                              className={`inline-block px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                                meta.source === 'Quote received'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : meta.source === 'Pilot result'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {meta.source}
                            </span>
                          </td>
                          <td className="px-1.5 py-[3px] text-slate-600">{meta.note}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Five-Year Financial Summary Table with Before Launch column */}
              <div className="space-y-1.5 pt-1">
                <span className="font-bold text-xs text-slate-800 block">
                  Five-Year Result Before Tax (RM)
                </span>
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 font-semibold text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-1.5 py-[3px]">Financial Metric</th>
                      <th className="px-1.5 py-[3px] text-right">Before Launch</th>
                      <th className="px-1.5 py-[3px] text-right">Year 1</th>
                      <th className="px-1.5 py-[3px] text-right">Year 2</th>
                      <th className="px-1.5 py-[3px] text-right">Year 3</th>
                      <th className="px-1.5 py-[3px] text-right">Year 4</th>
                      <th className="px-1.5 py-[3px] text-right">Year 5</th>
                      <th className="px-1.5 py-[3px] text-right font-bold">5-Yr Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono text-[10.5px]">
                    {[
                      { label: 'Booking fees paid online', key: 'billings' as const },
                      { label: 'Paid directly to providers', key: 'direct' as const },
                      { label: 'UNICSMED income', key: 'income' as const },
                      { label: 'Visit costs', key: 'visitCosts' as const },
                      { label: 'Patient marketing', key: 'patientMarketing' as const },
                      { label: 'Nurse recruitment & onboarding', key: 'nurseMarketing' as const },
                      { label: 'Partner commission', key: 'affiliate' as const },

                      { label: 'Core team & extra staff', key: 'team' as const },
                      { label: 'Office rent & utilities', key: 'office' as const },
                      { label: 'Hosting & software', key: 'hosting' as const },
                      { label: 'Insurance, accounting, pentest', key: 'other' as const },
                      { label: 'One-off setup costs', key: 'oneOff' as const },
                      { label: 'Result before tax', key: 'net' as const, isTotal: true },
                    ].map((row) => {
                      const sumBefore = result.months
                        .filter((m) => m.m <= 0)
                        .reduce((a, m) => a + m[row.key], 0);
                      const sumY = (y: number) =>
                        result.months
                          .filter((m) => m.m > 12 * (y - 1) && m.m <= 12 * y)
                          .reduce((a, m) => a + m[row.key], 0);
                      const totalAll = result.months.reduce((a, m) => a + m[row.key], 0);
                      return (
                        <tr key={row.label} className={row.isTotal ? 'bg-slate-100 font-bold' : ''}>
                          <td className="px-1.5 py-[3px] font-sans font-medium text-slate-900">{row.label}</td>
                          <td className="px-1.5 py-[3px] text-right">{formatRM(sumBefore)}</td>
                          <td className="px-1.5 py-[3px] text-right">{formatRM(sumY(1))}</td>
                          <td className="px-1.5 py-[3px] text-right">{formatRM(sumY(2))}</td>
                          <td className="px-1.5 py-[3px] text-right">{formatRM(sumY(3))}</td>
                          <td className="px-1.5 py-[3px] text-right">{formatRM(sumY(4))}</td>
                          <td className="px-1.5 py-[3px] text-right">{formatRM(sumY(5))}</td>
                          <td className={`px-1.5 py-[3px] text-right font-bold ${row.isTotal ? (totalAll >= 0 ? 'text-[#112D4E]' : 'text-[#B3341F]') : ''}`}>
                            {formatRM(totalAll)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
