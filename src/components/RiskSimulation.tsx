import React, { useState, useEffect, useTransition } from 'react';
import { Inputs } from '../engine.ts';
import { RiskResult } from '../types.ts';
import { runRiskSimulation } from '../utils/risk.ts';
import { formatRM } from '../utils/format.ts';
import { Dices, ShieldCheck, AlertCircle } from 'lucide-react';

interface RiskSimulationProps {
  inputs: Inputs;
}

type UncertaintyLevel = {
  id: string;
  label: string;
  multiplier: number;
  description: string;
};

const UNCERTAINTY_LEVELS: UncertaintyLevel[] = [
  { id: 'pilot', label: 'Tested in a pilot', multiplier: 0.5, description: '±50% narrower variance based on validated pilot trials.' },
  { id: 'informed', label: 'Informed estimates', multiplier: 1.0, description: 'Baseline variance based on clinical benchmarks and nurse surveys.' },
  { id: 'guesses', label: 'Mostly guesses', multiplier: 1.5, description: '±50% wider volatility reflecting exploratory assumptions.' },
];

export const RiskSimulation: React.FC<RiskSimulationProps> = ({ inputs }) => {
  const [uncertaintyId, setUncertaintyId] = useState<string>('informed');
  const [riskData, setRiskData] = useState<RiskResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeLevel = UNCERTAINTY_LEVELS.find((l) => l.id === uncertaintyId) || UNCERTAINTY_LEVELS[1];

  // Debounce 150ms after input changes as specified in prompt
  useEffect(() => {
    const timer = setTimeout(() => {
      startTransition(() => {
        const result = runRiskSimulation(inputs, activeLevel.multiplier, 2000);
        setRiskData(result);
      });
    }, 150);

    return () => clearTimeout(timer);
  }, [inputs, activeLevel.multiplier]);

  if (!riskData) {
    return (
      <section id="risk" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-64" />
          <div className="h-48 bg-slate-100 dark:bg-slate-900 rounded-xl" />
        </div>
      </section>
    );
  }

  // Histogram scaling
  const maxBinCount = Math.max(1, ...riskData.histogramBins.map((b) => b.count));
  const svgHeight = 160;
  const svgWidth = 720;
  const binWidth = svgWidth / riskData.histogramBins.length;

  return (
    <section id="risk" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        
        {/* Title and Uncertainty Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Dices className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Risk Simulation (2,000 Monte Carlo Runs)
              </h2>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              Stochastic simulation modeling simultaneous random deviations across demand, pricing, nurse retention, and launch delays using a fixed deterministic seed.
            </p>
          </div>

          {/* Uncertainty Level Selector */}
          <div className="space-y-1 self-start lg:self-auto">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              How uncertain are the assumptions?
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {UNCERTAINTY_LEVELS.map((level) => {
                const isSelected = level.id === uncertaintyId;
                return (
                  <button
                    key={level.id}
                    onClick={() => setUncertaintyId(level.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-all min-h-[40px] ${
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
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
            <div>
              <span className="text-xs font-bold tracking-wider uppercase text-emerald-400">
                5-Year Capital Payback Probability
              </span>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-white mt-1">
                {riskData.positiveChanceText}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {activeLevel.description} Based on 2,000 iterations.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700 shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <div>
                <div className="text-[11px] text-slate-400">Funding Coverage Rate</div>
                <div className="text-lg font-mono font-bold text-white tabular-nums">
                  {riskData.fundedShare.toFixed(1)}% of runs
                </div>
              </div>
            </div>
          </div>

          {/* Histogram Chart */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Distribution of 5-Year Cash Outcomes</span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#FF6F59]" />
                  <span>Deficit (&lt; RM0)</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#E6F5C8]" />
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
                        fill={isPositive ? '#E6F5C8' : '#FF6F59'}
                        opacity={0.85}
                        className="transition-all hover:opacity-100 cursor-pointer"
                      >
                        <title>{`${isPositive ? 'Surplus' : 'Deficit'}: ${bin.count} runs between ${formatRM(bin.min, { compact: true })} and ${formatRM(bin.max, { compact: true })}`}</title>
                      </rect>
                    </g>
                  );
                })}
              </svg>

              <div className="flex justify-between text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
                <span>{formatRM(riskData.histogramBins[0]?.min || 0, { compact: true })}</span>
                <span className="font-sans font-bold text-slate-300">RM0 Breakeven Line</span>
                <span>{formatRM(riskData.histogramBins[riskData.histogramBins.length - 1]?.max || 0, { compact: true })}</span>
              </div>
            </div>
          </div>

          {/* 3 Outcome Statistics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-rose-300 font-medium block">One-in-ten low (10th percentile)</span>
              <span className="font-heading text-xl font-bold font-mono tabular-nums text-white block mt-1">
                {formatRM(riskData.p10, { compact: true })}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">Tough launch, high churn conditions</span>
            </div>

            <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-emerald-300 font-medium block">Middle result (Median)</span>
              <span className="font-heading text-xl font-bold font-mono tabular-nums text-white block mt-1">
                {formatRM(riskData.median, { compact: true })}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">Expected central outcome across runs</span>
            </div>

            <div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-emerald-300 font-medium block">One-in-ten high (90th percentile)</span>
              <span className="font-heading text-xl font-bold font-mono tabular-nums text-white block mt-1">
                {formatRM(riskData.p90, { compact: true })}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">Accelerated adoption & high retention</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
