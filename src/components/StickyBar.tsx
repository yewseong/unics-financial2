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
  const keptPerVisit = result.keptPerVisit;

  return (
    <div className="sticky top-16 z-30 w-full bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#F9F7F7] border-b border-[#3F72AF]/30 dark:border-slate-800 shadow-sm backdrop-blur-md transition-all py-2 px-2 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-4 text-[13px]">
        {/* Left: Verdict */}
        <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
          {verdictStatus === 'viable' && <CheckCircle2 className="w-4 h-4 text-[#112D4E] dark:text-[#DBE2EF] shrink-0" />}
          {verdictStatus === 'viable-fixes' && <AlertTriangle className="w-4 h-4 text-amber-800 dark:text-amber-300 shrink-0" />}
          {verdictStatus === 'not-viable' && <XCircle className="w-4 h-4 text-[#B3341F] dark:text-[#FF8B78] shrink-0" />}
          <span className="font-heading font-bold text-[13px] sm:text-sm tracking-tight text-[#112D4E] dark:text-[#F9F7F7]">
            {verdictLabel}
          </span>
          <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[13px] font-mono bg-[#112D4E]/10 dark:bg-slate-800 text-[#112D4E] dark:text-[#F9F7F7] border border-[#112D4E]/20 dark:border-slate-700">
            {estimateCount}/{totalCount} estimates
          </span>
        </div>

        {/* Mobile metrics: funding needed & 5-year cash */}
        <div className="flex sm:hidden items-center gap-1.5 font-mono text-[13px] tabular-nums shrink-0">
          <span className={isFunded ? 'text-[#112D4E] dark:text-[#DBE2EF]' : 'text-[#B3341F] dark:text-[#FF8B78] font-bold'}>
            Need:{formatRM(result.fundingNeeded, { compact: true })}
          </span>
          <span>·</span>
          <span className={result.fiveYearCash >= 0 ? 'text-[#112D4E] dark:text-[#DBE2EF]' : 'text-[#B3341F] dark:text-[#FF8B78] font-bold'}>
            Cash:{formatRM(result.fiveYearCash, { compact: true })}
          </span>
        </div>

        {/* Center: Key metrics in tabular format */}
        <div className="hidden sm:flex items-center gap-6 text-[#112D4E] dark:text-slate-300 font-mono tabular-nums whitespace-nowrap overflow-x-auto py-0.5 text-[13px]">
          <div className="flex items-center gap-1.5">
            <span className="text-[#112D4E]/80 dark:text-slate-400 font-sans text-[13px]">Visits/mo (Y3):</span>
            <span className="font-bold text-[#112D4E] dark:text-white">
              {y3Breakeven !== null ? formatNumber(Math.round(y3Breakeven)) : 'Never'}
            </span>
          </div>

          <span className="text-[#112D4E]/30 dark:text-slate-700" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-[#112D4E]/80 dark:text-slate-400 font-sans text-[13px]">Kept/visit:</span>
            <span className="font-bold text-[#112D4E] dark:text-white">
              {formatRM(keptPerVisit)}
            </span>
          </div>

          <span className="text-[#112D4E]/30 dark:text-slate-700" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-[#112D4E]/80 dark:text-slate-400 font-sans text-[13px]">Funding:</span>
            <span className={`font-bold ${isFunded ? 'text-[#112D4E] dark:text-[#DBE2EF]' : 'text-[#B3341F] dark:text-[#FF8B78]'}`}>
              {formatRM(result.fundingNeeded, { compact: true })}
            </span>
            <span className="text-[#112D4E]/70 dark:text-slate-500 text-[13px]">/ {formatRM(fundingCommitted, { compact: true })}</span>
          </div>

          <span className="text-[#112D4E]/30 dark:text-slate-700" aria-hidden="true">|</span>

          <div className="flex items-center gap-1.5">
            <span className="text-[#112D4E]/80 dark:text-slate-400 font-sans text-[13px]">5-Yr Cash:</span>
            <span className={`font-bold ${result.fiveYearCash >= 0 ? 'text-[#112D4E] dark:text-[#DBE2EF]' : 'text-[#B3341F] dark:text-[#FF8B78]'}`}>
              {formatRM(result.fiveYearCash, { compact: true })}
            </span>
          </div>
        </div>

        {/* Right: Quick link to assumptions (shortened to Edit below 640px per Prompt 9 Item 8) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onJumpToAssumptions}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-[13px] font-semibold bg-[#112D4E] hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 text-white rounded-md shadow-xs transition-colors whitespace-nowrap min-h-[44px] cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Change assumptions</span>
            <span className="sm:hidden">Edit</span>
          </button>
        </div>
      </div>
    </div>
  );
};
