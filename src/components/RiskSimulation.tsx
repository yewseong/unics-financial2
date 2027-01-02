import React from 'react';
import { RiskResult } from '../types.ts';
import { formatRM } from '../utils/format.ts';
import { Dices, ShieldCheck } from 'lucide-react';

export interface UncertaintyLevel {
  id: string;
  label: string;
  multiplier: number;
  description: string;
}

export const UNCERTAINTY_LEVELS: UncertaintyLevel[] = [
  { id: 'pilot', label: 'Tested in a pilot', multiplier: 0.5, description: '±50% narrower variance based on validated pilot trials.' },
  { id: 'informed', label: 'Informed estimates', multiplier: 1.0, description: 'Baseline variance based on clinical benchmarks and nurse surveys.' },
  { id: 'guesses', label: 'Mostly guesses', multiplier: 1.5, description: '±50% wider volatility reflecting exploratory assumptions.' },
];

interface RiskSimulationProps {
  riskData: RiskResult | null;
  uncertaintyId: string;
  onChangeUncertainty: (id: string) => void;
}

export const RiskSimulation: React.FC<RiskSimulationProps> = ({
  riskData,
  uncertaintyId,
  onChangeUncertainty,
}) => {
  const activeLevel = UNCERTAINTY_LEVELS.find((l) => l.id === uncertaintyId) || UNCERTAINTY_LEVELS[1];

  // Histogram scaling
  const maxBinCount = riskData ? Math.max(1, ...riskData.histogramBins.map((b) => b.count)) : 1;
  const svgHeight = 160;
  const svgWidth = 720;
  const binWidth = riskData ? svgWidth / riskData.histogramBins.length : 30;

  return (
    <section id="risk" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        {/* Title and Uncertainty Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Dices className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Risk Simulation (2,000 Scenarios)
              </h2>
            </div>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              Simulation modeling simultaneous random shifts across patient demand, pricing, nurse retention, and launch delays using a fixed reproducible seed.
            </p>
          </div>

          {/* Uncertainty Level Selector (flex-wrap for 360px viewport per Prompt 8 Item 21) */}
          <div className="space-y-1 self-start lg:self-auto">
            <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 block">
              How uncertain are the assumptions?
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {UNCERTAINTY_LEVELS.map((level) => {
                const isSelected = level.id === uncertaintyId;
                return (
                  <button
                    key={level.id}
                    onClick={() => onChangeUncertainty(level.id)}
                    className={`px-3 py-2 text-[13px] font-medium rounded-lg whitespace-nowrap transition-all min-h-[44px] cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {level.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Headline Result Card */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-md border border-slate-800 space-y-6">
          {!riskData ? (
            <div className="py-12 text-center space-y-3">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-[#7FA8D9] border-t-transparent" />
              <div className="font-heading text-lg font-bold text-white">
                Calculating 2,000 scenarios in background worker...
              </div>
              <p className="text-[13px] text-slate-400">
                Evaluating simultaneous shifts across patient demand, pricing, nurse retention, and launch delays.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
                <div>
                  <span className="text-[13px] font-bold tracking-wider uppercase text-[#7FA8D9]">
                    5-Year Capital Payback Probability
                  </span>
                  <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-white mt-1">
                    {riskData.positiveChanceText}
                  </h3>
                  <p className="text-[13px] text-slate-400 mt-1">
                    {activeLevel.description} Based on 2,000 iterations.
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700 shrink-0">
                  <ShieldCheck className="w-5 h-5 text-[#7FA8D9]" />
                  <div>
                    <div className="text-[13px] text-slate-400">Funding Coverage Rate</div>
                    <div className="text-lg font-mono font-bold text-white tabular-nums">
                      {riskData.fundedShare.toFixed(1)}% of runs
                    </div>
                  </div>
                </div>
              </div>

              {/* Histogram Chart */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[13px] text-slate-400">
                  <span>Distribution of 5-Year Cash Outcomes</span>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#FF6F59]" />
                      <span>Deficit (&lt; RM0)</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#7FA8D9]" />
                      <span>Surplus (&ge; RM0)</span>
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 overflow-hidden">
                  <svg className="w-full h-36 overflow-visible" viewBox={`0 0 ${svgWidth} ${svgHeight}`}>
                    {/* Horizontal Baseline */}
                    <line x1="0" y1={svgHeight - 15} x2={svgWidth} y2={svgHeight - 15} stroke="#334155" strokeWidth="1" />

                    {/* Histogram Bars */}
                    {riskData.histogramBins.map((bin, idx) => {
                      const x = idx * binWidth;
                      const barH = (bin.count / maxBinCount) * (svgHeight - 30);
                      const y = svgHeight - 15 - barH;
                      const isPositive = bin.isPositive;

                      return (
                        <g key={idx}>
                          <rect
                            x={x + 1}
                            y={y}
                            width={binWidth - 2}
                            height={Math.max(2, barH)}
                            rx={2}
                            fill={isPositive ? '#7FA8D9' : '#FF6F59'}
                            opacity={0.85}
                            className="transition-all hover:opacity-100 cursor-pointer"
                          >
                            <title>{`${isPositive ? 'Surplus' : 'Deficit'}: ${bin.count} runs between ${formatRM(bin.min, { compact: true })} and ${formatRM(bin.max, { compact: true })}`}</title>
                          </rect>
                        </g>
                      );
                    })}
                  </svg>

                  <div className="flex justify-between text-[13px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
                    <span>{formatRM(riskData.histogramBins[0]?.min || 0, { compact: true })}</span>
                    <span className="font-sans font-bold text-slate-300">RM0 Breakeven Line</span>
                    <span>{formatRM(riskData.histogramBins[riskData.histogramBins.length - 1]?.max || 0, { compact: true })}</span>
                  </div>
                </div>
              </div>

              {/* 3 Outcome Statistics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800">
                  <span className="text-[13px] text-rose-300 font-medium block">One-in-ten low (10th percentile)</span>
                  <span className="font-heading text-xl font-bold font-mono tabular-nums text-white block mt-1">
                    {formatRM(riskData.p10, { compact: true })}
                  </span>
                  <span className="text-[13px] text-slate-400 mt-1 block">Tough launch, high churn conditions</span>
                </div>

                <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800">
                  <span className="text-[13px] text-[#7FA8D9] font-medium block">Middle result (Median)</span>
                  <span className="font-heading text-xl font-bold font-mono tabular-nums text-white block mt-1">
                    {formatRM(riskData.median, { compact: true })}
                  </span>
                  <span className="text-[13px] text-slate-400 mt-1 block">Expected central outcome across runs</span>
                </div>

                <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800">
                  <span className="text-[13px] text-[#7FA8D9] font-medium block">One-in-ten high (90th percentile)</span>
                  <span className="font-heading text-xl font-bold font-mono tabular-nums text-white block mt-1">
                    {formatRM(riskData.p90, { compact: true })}
                  </span>
                  <span className="text-[13px] text-slate-400 mt-1 block">Accelerated adoption & high retention</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
