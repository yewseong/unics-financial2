import React, { useState, useRef } from 'react';
import { Inputs, Month } from '../engine.ts';
import { SimulationResult, ScenarioPreset, AssumptionsMetadataMap } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { PRESET_SCENARIOS } from '../constants/presets.ts';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  TrendingUp,
  DollarSign,
  Award,
  Users,
  FileText,
  FileSpreadsheet,
  Tag,
} from 'lucide-react';

interface HeroSummaryProps {
  inputs: Inputs;
  result: SimulationResult;
  metadata: AssumptionsMetadataMap;
  selectedPresetId: string | null;
  onSelectPreset: (preset: ScenarioPreset) => void;
  allTestsPassed: boolean;
  onOpenReportModal: () => void;
  onDownloadExcel: () => void;
}

export const HeroSummary: React.FC<HeroSummaryProps> = ({
  inputs,
  result,
  metadata,
  selectedPresetId,
  onSelectPreset,
  allTestsPassed,
  onOpenReportModal,
  onDownloadExcel,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<Month | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Verdict calculation
  let verdictTitle = '';
  let verdictStatus: 'viable' | 'viable-fixes' | 'not-viable' = 'not-viable';
  let verdictHeadline = '';

  if (result.npv < 0) {
    verdictStatus = 'not-viable';
    verdictTitle = 'Not viable as set';
    verdictHeadline = `Not viable as set — falls short of the ${inputs.requiredReturnPct}% required yearly return benchmark.`;
  } else if (allTestsPassed) {
    verdictStatus = 'viable';
    verdictTitle = 'Viable';
    verdictHeadline = `Viable — satisfies all seven viability tests and generates ${formatRM(result.fiveYearCash, { compact: true })} in five-year net cash.`;
  } else {
    verdictStatus = 'viable-fixes';
    verdictTitle = 'Viable with fixes';
    verdictHeadline = `Viable with fixes — positive discounted return achieved, but key operational thresholds require adjustment before launch.`;
  }

  // Break-even visits: Year 3 and Year 1
  const y3Breakeven = result.breakEvenVisits[2];
  const y1Breakeven = result.breakEvenVisits[0];

  const y3Text = y3Breakeven !== null ? `${formatNumber(Math.round(y3Breakeven))} visits/mo` : 'unachievable';
  const y1Text = y1Breakeven !== null ? `${formatNumber(Math.round(y1Breakeven))} visits/mo in year 1` : 'no year 1 breakeven';

  const fundingDiff = result.fundingNeeded - inputs.funding;
  const fundingText = fundingDiff > 0
    ? `deepest cash deficit requires ${formatRM(result.fundingNeeded, { compact: true })} (${formatRM(fundingDiff, { compact: true })} more than committed ${formatRM(inputs.funding, { compact: true })})`
    : `deepest cash deficit requires ${formatRM(result.fundingNeeded, { compact: true })} (fully covered by committed ${formatRM(inputs.funding, { compact: true })})`;

  const summaryLine = `Requires ${y3Text} to break even in year 3 (${y1Text}); ${fundingText}.`;

  const keptPerVisit = result.unit.contribution - result.payrollPerVisit;

  // Chart coordinates math
  const months = result.months;
  const minCash = Math.min(0, ...months.map((m) => m.cumulative));
  const maxCash = Math.max(0, ...months.map((m) => m.cumulative));

  const padTop = 30;
  const padBottom = 40;
  const padLeft = 70;
  const padRight = 30;
  const width = 1000;
  const height = 380;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const yRange = (maxCash - minCash) || 1;
  const getY = (val: number) => padTop + plotHeight * (1 - (val - minCash) / yRange);
  const zeroY = getY(0);

  const getX = (index: number) => {
    if (months.length <= 1) return padLeft;
    return padLeft + (index / (months.length - 1)) * plotWidth;
  };

  const points = months.map((m, idx) => ({
    x: getX(idx),
    y: getY(m.cumulative),
    month: m,
  }));

  const lineD = points.length > 0
    ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
    : '';

  const areaD = points.length > 0
    ? `M ${points[0].x} ${zeroY} ` +
      points.map((p) => `L ${p.x} ${p.y}`).join(' ') +
      ` L ${points[points.length - 1].x} ${zeroY} Z`
    : '';

  const deepestIdx = months.findIndex((m) => m.m === result.lowestMonth);
  const deepestPoint = deepestIdx >= 0 ? points[deepestIdx] : null;

  const paybackIdx = result.paybackMonth !== null ? months.findIndex((m) => m.m === result.paybackMonth) : -1;
  const paybackPoint = paybackIdx >= 0 ? points[paybackIdx] : null;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || points.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * width;

    let closest = points[0];
    let minDistance = Math.abs(mouseX - closest.x);
    for (let i = 1; i < points.length; i++) {
      const dist = Math.abs(mouseX - points[i].x);
      if (dist < minDistance) {
        minDistance = dist;
        closest = points[i];
      }
    }
    setHoveredMonth(closest.month);
    setMousePos({ x: closest.x, y: closest.y });
  };

  const handlePointerLeave = () => {
    setHoveredMonth(null);
    setMousePos(null);
  };

  let estimateCount = 0;
  let quoteCount = 0;
  let pilotCount = 0;
  Object.values(metadata).forEach((m) => {
    if (m.source === 'Estimate') estimateCount++;
    else if (m.source === 'Quote received') quoteCount++;
    else if (m.source === 'Pilot result') pilotCount++;
  });
  const totalAssumptions = Object.keys(metadata).length;

  return (
    <section id="overview" className="w-full bg-[#00463C] text-white pt-8 pb-14 px-4 sm:px-6 lg:px-8 border-b border-emerald-950">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Starting Assumptions Disclaimer Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-200/90 pb-3 border-b border-emerald-800/60">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E6F5C8]" aria-hidden="true" />
            <span>All inputs are starting baseline assumptions for UNICSMED to validate and replace as clinical pilot data arrives.</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-emerald-300 font-mono">Currency: Malaysian Ringgit (RM)</span>
          </div>
        </div>

        {/* Top Controls: Preset Scenarios & Export Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold tracking-wider uppercase text-emerald-300 block mb-1">
              Select Operating Scenario
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESET_SCENARIOS.map((preset) => {
                const isSelected = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => onSelectPreset(preset)}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-all border whitespace-nowrap min-h-[44px] flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[#E6F5C8] text-[#00463C] border-[#E6F5C8] shadow-md font-semibold'
                        : 'bg-emerald-900/40 text-emerald-100 hover:bg-emerald-800/60 border-emerald-700/60'
                    }`}
                  >
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            <button
              onClick={onDownloadExcel}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-900/50 hover:bg-emerald-800 text-emerald-100 border border-emerald-700/60 transition-colors min-h-[44px]"
              title="Download full model workbook"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#E6F5C8]" />
              <span>Download Excel</span>
            </button>

            <button
              onClick={onOpenReportModal}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E6F5C8] text-[#00463C] hover:bg-white transition-colors shadow-sm min-h-[44px]"
              title="Generate board memorandum"
            >
              <FileText className="w-4 h-4 text-[#00463C]" />
              <span>Download PDF Report</span>
            </button>
          </div>
        </div>

        {/* Verdict Headline and Subtitle */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {verdictStatus === 'viable' && <CheckCircle2 className="w-6 h-6 text-[#E6F5C8] shrink-0" />}
              {verdictStatus === 'viable-fixes' && <AlertTriangle className="w-6 h-6 text-amber-300 shrink-0" />}
              {verdictStatus === 'not-viable' && <XCircle className="w-6 h-6 text-[#FF6F59] shrink-0" />}
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Verdict: {verdictTitle}
              </span>
            </div>

            <div className="flex items-center gap-2 bg-emerald-950/70 border border-emerald-700/70 px-3.5 py-1.5 rounded-lg text-xs">
              <Tag className="w-3.5 h-3.5 text-[#E6F5C8]" />
              <span className="text-emerald-100">
                <strong className="text-white font-mono font-bold">{estimateCount} of {totalAssumptions}</strong> assumptions are still Estimates
              </span>
              <span className="text-emerald-300/80 text-[11px] hidden sm:inline">
                ({quoteCount} quotes, {pilotCount} pilot results)
              </span>
            </div>
          </div>

          <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
            {verdictHeadline}
          </h1>

          <p className="text-base sm:text-lg text-emerald-100/90 font-medium">
            {summaryLine}
          </p>
        </div>

        {/* Four Core Metric Figures */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-emerald-950/50 border border-emerald-800/60 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-300 mb-1">
              <span>Visits/month to break even in year 3</span>
              <TrendingUp className="w-4 h-4 opacity-75" />
            </div>
            <div className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
              {y3Breakeven !== null ? formatNumber(Math.round(y3Breakeven)) : 'Never'}
            </div>
            <div className="text-xs text-emerald-200/70 mt-1">
              {y1Breakeven !== null ? `${formatNumber(Math.round(y1Breakeven))} visits/mo in year 1` : 'Year 1 has negative unit/fixed gap'}
            </div>
          </div>

          <div className="bg-emerald-950/50 border border-emerald-800/60 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-300 mb-1">
              <span>Funding needed</span>
              <DollarSign className="w-4 h-4 opacity-75" />
            </div>
            <div className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatRM(result.fundingNeeded, { compact: true })}
            </div>
            <div className={`text-xs font-medium mt-1 ${result.fundingNeeded <= inputs.funding ? 'text-[#E6F5C8]' : 'text-[#FF6F59]'}`}>
              {result.fundingNeeded <= inputs.funding
                ? `Covered (${formatRM(inputs.funding, { compact: true })} committed)`
                : `Deficit of ${formatRM(result.fundingNeeded - inputs.funding, { compact: true })}`}
            </div>
          </div>

          <div className="bg-emerald-950/50 border border-emerald-800/60 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-300 mb-1">
              <span>Kept per visit</span>
              <Award className="w-4 h-4 opacity-75" />
            </div>
            <div className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatRM(keptPerVisit)}
            </div>
            <div className="text-xs text-emerald-200/70 mt-1">
              {inputs.ftSalaried
                ? `Patient pays ${formatRM(result.unit.patientPays)} · incl. ${formatRM(result.payrollPerVisit)} salary/visit`
                : `Patient pays ${formatRM(result.unit.patientPays)} · Provider ${formatRM(result.unit.providerKeeps)}`}
            </div>
          </div>

          <div className="bg-emerald-950/50 border border-emerald-800/60 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-300 mb-1">
              <span>Cash after five years</span>
              <Users className="w-4 h-4 opacity-75" />
            </div>
            <div className={`font-heading text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${result.fiveYearCash >= 0 ? 'text-[#E6F5C8]' : 'text-[#FF6F59]'}`}>
              {formatRM(result.fiveYearCash, { compact: true })}
            </div>
            <div className="text-xs text-emerald-200/70 mt-1">
              {result.paybackMonth !== null ? `Capital returned Month ${result.paybackMonth}` : 'No capital payback in 5 yrs'}
            </div>
          </div>
        </div>

        {/* Large Cumulative Cash Chart */}
        <div className="bg-emerald-950/70 border border-emerald-800/70 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-bold text-white">Cumulative Cash Flow (Pre-Launch to Month 60)</h2>
              <p className="text-xs text-emerald-200/70">Hover or touch the graph to inspect monthly figures, provider capacity and cash trajectory.</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-emerald-200">
                <span className="w-3 h-3 rounded-xs bg-[#E6F5C8]" aria-hidden="true" />
                <span>Profitable Surplus</span>
              </span>
              <span className="flex items-center gap-1.5 text-emerald-200">
                <span className="w-3 h-3 rounded-xs bg-[#FF6F59]" aria-hidden="true" />
                <span>Cash Deficit / Investment</span>
              </span>
            </div>
          </div>

          {/* Interactive Chart Container */}
          <div className="relative w-full overflow-hidden select-none touch-none">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto cursor-crosshair overflow-visible"
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
            >
              <defs>
                <clipPath id="aboveZeroClip">
                  <rect x={padLeft} y={0} width={plotWidth} height={zeroY} />
                </clipPath>
                <clipPath id="belowZeroClip">
                  <rect x={padLeft} y={zeroY} width={plotWidth} height={height - zeroY} />
                </clipPath>
                <linearGradient id="positiveGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E6F5C8" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#E6F5C8" stopOpacity="0.10" />
                </linearGradient>
                <linearGradient id="negativeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF6F59" stopOpacity="0.10" />
                  <stop offset="100%" stopColor="#FF6F59" stopOpacity="0.45" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[-3_000_000, -2_000_000, -1_000_000, 0, 1_000_000, 2_000_000, 3_000_000, 4_000_000, 6_000_000].map((gridVal) => {
                if (gridVal < minCash || gridVal > maxCash) return null;
                const gy = getY(gridVal);
                const isZero = gridVal === 0;
                return (
                  <g key={gridVal}>
                    <line
                      x1={padLeft}
                      y1={gy}
                      x2={width - padRight}
                      y2={gy}
                      stroke={isZero ? '#E6F5C8' : '#065F46'}
                      strokeWidth={isZero ? 1.5 : 1}
                      strokeDasharray={isZero ? 'none' : '4 4'}
                      opacity={isZero ? 0.9 : 0.4}
                    />
                    <text
                      x={padLeft - 10}
                      y={gy + 4}
                      fill={isZero ? '#E6F5C8' : '#A7F3D0'}
                      fontSize="11"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {formatRM(gridVal, { compact: true })}
                    </text>
                  </g>
                );
              })}

              {/* Month X-Axis Ticks */}
              {months.map((m, idx) => {
                const isKeyMonth = m.m === 1 || m.m === 12 || m.m === 24 || m.m === 36 || m.m === 48 || m.m === 60;
                if (!isKeyMonth) return null;
                const gx = getX(idx);
                return (
                  <g key={m.m}>
                    <line x1={gx} y1={padTop} x2={gx} y2={height - padBottom} stroke="#065F46" strokeWidth={1} strokeDasharray="3 3" opacity={0.3} />
                    <text
                      x={gx}
                      y={height - padBottom + 18}
                      fill="#A7F3D0"
                      fontSize="11"
                      textAnchor="middle"
                      fontFamily="sans-serif"
                    >
                      {m.m <= 0 ? `Pre M${m.m}` : `M${m.m}`}
                    </text>
                  </g>
                );
              })}

              {/* Filled Area Above Zero */}
              <path d={areaD} fill="url(#positiveGrad)" clipPath="url(#aboveZeroClip)" />

              {/* Filled Area Below Zero */}
              <path d={areaD} fill="url(#negativeGrad)" clipPath="url(#belowZeroClip)" />

              {/* Zero Baseline */}
              <line
                x1={padLeft}
                y1={zeroY}
                x2={width - padRight}
                y2={zeroY}
                stroke="#E6F5C8"
                strokeWidth={1.5}
                strokeDasharray="4 2"
                opacity={0.8}
              />

              {/* Cash Flow Line */}
              <path
                d={lineD}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={2.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Deepest Cash Deficit Marker */}
              {deepestPoint && (
                <g>
                  <circle cx={deepestPoint.x} cy={deepestPoint.y} r={6} fill="#FF6F59" stroke="#FFFFFF" strokeWidth={2} />
                  <rect
                    x={Math.max(padLeft, Math.min(width - padRight - 150, deepestPoint.x - 70))}
                    y={Math.min(height - padBottom - 30, deepestPoint.y + 12)}
                    width={140}
                    height={24}
                    rx={4}
                    fill="#1F2937"
                    stroke="#FF6F59"
                    strokeWidth={1}
                  />
                  <text
                    x={Math.max(padLeft, Math.min(width - padRight - 150, deepestPoint.x - 70)) + 70}
                    y={Math.min(height - padBottom - 30, deepestPoint.y + 12) + 16}
                    fill="#FF6F59"
                    fontSize="11"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    Deepest: {formatRM(result.fundingNeeded, { compact: true })} (M{result.lowestMonth})
                  </text>
                </g>
              )}

              {/* Payback Month Marker */}
              {paybackPoint && (
                <g>
                  <circle cx={paybackPoint.x} cy={paybackPoint.y} r={6} fill="#E6F5C8" stroke="#00463C" strokeWidth={2} />
                  <rect
                    x={Math.max(padLeft, Math.min(width - padRight - 130, paybackPoint.x - 65))}
                    y={Math.max(padTop + 5, paybackPoint.y - 32)}
                    width={130}
                    height={24}
                    rx={4}
                    fill="#1F2937"
                    stroke="#E6F5C8"
                    strokeWidth={1}
                  />
                  <text
                    x={Math.max(padLeft, Math.min(width - padRight - 130, paybackPoint.x - 65)) + 65}
                    y={Math.max(padTop + 5, paybackPoint.y - 32) + 16}
                    fill="#E6F5C8"
                    fontSize="11"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    Payback: Month {result.paybackMonth}
                  </text>
                </g>
              )}

              {/* Active Hover Scrubbing Line */}
              {mousePos && hoveredMonth && (
                <g>
                  <line
                    x1={mousePos.x}
                    y1={padTop}
                    x2={mousePos.x}
                    y2={height - padBottom}
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    opacity={0.8}
                  />
                  <circle cx={mousePos.x} cy={mousePos.y} r={6} fill="#E6F5C8" stroke="#00463C" strokeWidth={2.5} />
                </g>
              )}
            </svg>

            {/* Interactive Tooltip Card */}
            {hoveredMonth && mousePos && (
              <div
                className="absolute z-30 pointer-events-none bg-slate-900/95 text-white border border-emerald-500/40 rounded-lg p-3.5 shadow-xl backdrop-blur-sm text-xs min-w-[240px]"
                style={{
                  left: `${Math.min(78, Math.max(12, (mousePos.x / width) * 100))}%`,
                  top: mousePos.y > height / 2 ? '12%' : '52%',
                  transform: 'translateX(-50%)',
                }}
              >
                <div className="font-heading font-bold text-sm text-[#E6F5C8] border-b border-slate-700/80 pb-1.5 mb-1.5 flex justify-between items-center">
                  <span>{hoveredMonth.m <= 0 ? `Pre-Launch Month ${hoveredMonth.m}` : `Month ${hoveredMonth.m}`}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${hoveredMonth.net >= 0 ? 'bg-emerald-950 text-[#E6F5C8]' : 'bg-rose-950 text-[#FF6F59]'}`}>
                    {hoveredMonth.net >= 0 ? 'Profit' : 'Deficit'}
                  </span>
                </div>
                <div className="space-y-1 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">Cumulative Cash:</span>
                    <span className={`font-bold ${hoveredMonth.cumulative >= 0 ? 'text-[#E6F5C8]' : 'text-[#FF6F59]'}`}>
                      {formatRM(hoveredMonth.cumulative)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">Monthly Net:</span>
                    <span className={hoveredMonth.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {formatRM(hoveredMonth.net)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">Completed Visits:</span>
                    <span className="text-white">{formatNumber(Math.round(hoveredMonth.visits))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">Full-time Staff:</span>
                    <span className="text-white">{hoveredMonth.ft.toFixed(1)} ({(hoveredMonth.ftBooked * 100).toFixed(0)}% booked)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-sans">Part-time Nurses:</span>
                    <span className="text-white">{hoveredMonth.pt.toFixed(1)} ({(hoveredMonth.ptBooked * 100).toFixed(0)}% booked)</span>
                  </div>
                  {inputs.doctorSharePct > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans">Doctors:</span>
                      <span className="text-white">{hoveredMonth.doctors.toFixed(1)} ({(hoveredMonth.docBooked * 100).toFixed(0)}% booked)</span>
                    </div>
                  )}
                  {hoveredMonth.lostOfficeHours + hoveredMonth.lostAfterHours + hoveredMonth.lostDoctor > 0 && (
                    <div className="flex justify-between text-rose-300 font-semibold pt-1 border-t border-slate-800">
                      <span className="font-sans">Visits Lost:</span>
                      <span>{Math.round(hoveredMonth.lostOfficeHours + hoveredMonth.lostAfterHours + hoveredMonth.lostDoctor)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
