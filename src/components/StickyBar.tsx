import React from 'react';
import { SimulationResult } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { CheckCircle2, AlertTriangle, XCircle, Sliders } from 'lucide-react';

interface StickyBarProps {
  result: SimulationResult;
  fundingCommitted: number;
  allTestsPassed: boolean;
  estimateCount: number;
  totalCount: number;
  onJumpToAssumptions: () => void;
}

export const StickyBar: React.FC<StickyBarProps> = ({
  result,
  fundingCommitted,
  allTestsPassed,
  estimateCount,
  totalCount,
  onJumpToAssumptions,
}) => {
  let verdictStatus: 'viable' | 'viable-fixes' | 'not-viable' = 'not-viable';
  let verdictLabel = '';

  if (result.npv < 0) {
    verdictStatus = 'not-viable';
    verdictLabel = 'Not viable as set';
  } else if (allTestsPassed) {
    verdictStatus = 'viable';
    verdictLabel = 'Viable';
  } else {
    verdictStatus = 'viable-fixes';
    verdictLabel = 'Viable with fixes';
  }

  const isFunded = result.fundingNeeded <= fundingCommitted;
  const y3Breakeven = result.breakEvenVisits[2];
  const keptPerVisit = result.unit.contribution - result.payrollPerVisit;

  return (
    <div className="sticky top-16 z-30 w-full bg-slate-900/95 dark:bg-slate-950/95 text-white border-b border-slate-800 shadow-md backdrop-blur-md transition-all py-2.5 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs">
        {/* Left: Verdict */}
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          {verdictStatus === 'viable' && <CheckCircle2 className="w-4 h-4 text-[#E6F5C8] shrink-0" />}
          {verdictStatus === 'viable-fixes' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
          {verdictStatus === 'not-viable' && <XCircle className="w-4 h-4 text-[#FF6F59] shrink-0" />}
          <span className="font-heading font-bold text-sm tracking-tight">
            {verdictLabel}
          </span>
          <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
            {estimateCount}/{totalCount} estimates
          </span>
        </div>

        {/* Center: Key metrics in tabular format */}
        <div className="hidden sm:flex items-center gap-6 text-slate-300 font-mono tabular-nums whitespace-nowrap overflow-x-auto py-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-sans text-xs">Visits/mo (Y3):</span>
            <span className="font-semibold text-white">
              {y3Breakeven !== null ? formatNumber(Math.round(y3Breakeven)) : 'Never'}
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-sans text-xs">Kept/visit:</span>
            <span className="font-semibold text-white">
              {formatRM(keptPerVisit)}
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-sans text-xs">Funding:</span>
            <span className={`font-semibold ${isFunded ? 'text-emerald-400' : 'text-[#FF6F59]'}`}>
              {formatRM(result.fundingNeeded, { compact: true })}
            </span>
            <span className="text-slate-500 text-[11px]">/ {formatRM(fundingCommitted, { compact: true })}</span>
          </div>

          <span className="text-slate-700" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-sans text-xs">5-Yr Cash:</span>
            <span className={`font-semibold ${result.fiveYearCash >= 0 ? 'text-[#E6F5C8]' : 'text-[#FF6F59]'}`}>
              {formatRM(result.fiveYearCash, { compact: true })}
            </span>
          </div>
        </div>

        {/* Right: Quick link to assumptions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onJumpToAssumptions}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md shadow-sm transition-colors whitespace-nowrap min-h-[36px]"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Change assumptions</span>
          </button>
        </div>
      </div>
    </div>
  );
};
