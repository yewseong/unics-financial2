import React, { useState } from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult } from '../types.ts';
import { formatRM } from '../utils/format.ts';

interface WaterfallChartProps {
  inputs: Inputs;
  result: SimulationResult;
}

export const WaterfallChart: React.FC<WaterfallChartProps> = ({
  inputs,
  result,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const u = result.unit;
  const messagingAndInsurance = inputs.messaging + inputs.insurance;

  // Exact 10-step sequence specified by prompt
  const steps = [
    {
      label: 'Patient pays',
      value: u.patientPays,
      type: 'start' as const,
      desc: 'Average gross bill paid by patient per visit (visit fee + consumables + booking fee on top if enabled).',
    },
    {
      label: 'Nurse keeps',
      value: -u.nurseKeeps,
      type: 'decrease' as const,
      desc: 'Visit fee minus UNICSMED platform commission transferred directly to the attending nurse.',
    },
    {
      label: 'Cost of dressings',
      value: -inputs.consumables,
      type: 'decrease' as const,
      desc: 'Consumables and sterile wound care supplies billed to the patient.',
    },
    {
      label: 'Product margin',
      value: u.productMargin,
      type: 'increase' as const,
      desc: 'Profit margin earned by UNICSMED on dressings procured through the company.',
    },
    {
      label: 'Forfeited booking fees',
      value: u.forfeitNet,
      type: 'increase' as const,
      desc: 'Net share (50%) of forfeited RM50 booking fees from late cancellations and no-shows.',
    },
    {
      label: 'Payment fees',
      value: -u.gateway,
      type: 'decrease' as const,
      desc: 'Payment gateway percentage and fixed charges across booking fee and final balance.',
    },
    {
      label: 'Refunds',
      value: -u.refunds,
      type: 'decrease' as const,
      desc: 'Allowance for patient disputes, chargebacks, and unpaid balances.',
    },
    {
      label: 'Messages & insurance',
      value: -messagingAndInsurance,
      type: 'decrease' as const,
      desc: 'WhatsApp/SMS transactional notifications, map APIs, and clinical malpractice incident reserve.',
    },
    {
      label: 'Support staff',
      value: -u.support,
      type: 'decrease' as const,
      desc: 'Per-visit allocation for customer care, nurse dispatch, and operations support.',
    },
    {
      label: 'UNICSMED keeps',
      value: u.contribution,
      type: 'total' as const,
      desc: 'Final net contribution margin retained by UNICSMED on each completed visit.',
    },
  ];

  // Calculate cumulative bounds for waterfall bars
  let currentRunning = 0;
  const barData = steps.map((step, idx) => {
    let startVal = currentRunning;
    let endVal = currentRunning;

    if (step.type === 'start') {
      startVal = 0;
      endVal = step.value;
      currentRunning = endVal;
    } else if (step.type === 'total') {
      startVal = 0;
      endVal = step.value;
    } else {
      endVal = currentRunning + step.value;
      currentRunning = endVal;
    }

    return {
      ...step,
      startVal,
      endVal,
      topVal: Math.max(startVal, endVal),
      bottomVal: Math.min(startVal, endVal),
    };
  });

  // Scale bounds
  const maxVal = Math.max(...barData.map((b) => b.topVal)) * 1.05;
  const minVal = Math.min(0, ...barData.map((b) => b.bottomVal));
  const range = maxVal - minVal || 1;

  const chartHeight = 320;
  const getY = (val: number) => chartHeight - ((val - minVal) / range) * (chartHeight - 40) - 20;
  const zeroY = getY(0);

  return (
    <section id="waterfall" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Where One Visit’s Money Goes
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
              Unit economics waterfall per patient visit. Shows the exact cash reconciliation from patient gross payment to UNICSMED’s retained contribution margin.
            </p>
          </div>

          <div className="text-xs font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/60 self-start sm:self-auto">
            <span>UNICSMED Keeps: {formatRM(u.contribution)}</span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#00463C] dark:bg-[#E6F5C8]" />
            <span className="text-slate-700 dark:text-slate-300">Base / Total Retained</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-emerald-500" />
            <span className="text-slate-700 dark:text-slate-300">Revenue Inflow</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#FF6F59]" />
            <span className="text-slate-700 dark:text-slate-300">Direct Cost Outflow</span>
          </span>
        </div>

        {/* Visual Waterfall Container */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 shadow-xs overflow-x-auto">
          <div className="min-w-[760px]">
            {/* SVG Plot */}
            <div className="relative h-[320px] w-full">
              <svg className="w-full h-full overflow-visible" viewBox={`0 0 800 ${chartHeight}`}>
                {/* Horizontal Zero Line */}
                <line
                  x1="0"
                  y1={zeroY}
                  x2="800"
                  y2={zeroY}
                  stroke="#94A3B8"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  opacity={0.6}
                />

                {/* Bars & Connecting lines */}
                {barData.map((bar, idx) => {
                  const barWidth = 52;
                  const gap = (800 - barWidth * barData.length) / (barData.length + 1);
                  const x = gap + idx * (barWidth + gap);
                  const y = getY(bar.topVal);
                  const h = Math.max(3, getY(bar.bottomVal) - y);

                  let fillColor = '#00463C';
                  if (bar.type === 'start' || bar.type === 'total') {
                    fillColor = bar.endVal >= 0 ? '#00463C' : '#FF6F59';
                  } else if (bar.type === 'increase') {
                    fillColor = '#10B981';
                  } else {
                    fillColor = '#FF6F59';
                  }

                  const isHovered = hoveredIdx === idx;

                  // Next connector line
                  const nextBar = barData[idx + 1];
                  const nextConnectorY = nextBar ? getY(bar.endVal) : null;
                  const nextX = gap + (idx + 1) * (barWidth + gap);

                  return (
                    <g key={bar.label}>
                      {/* Connector line to next bar */}
                      {nextBar && nextConnectorY !== null && (
                        <line
                          x1={x + barWidth}
                          y1={nextConnectorY}
                          x2={nextX}
                          y2={nextConnectorY}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                          opacity={0.7}
                        />
                      )}

                      {/* Bar Rectangle */}
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={h}
                        rx={4}
                        fill={fillColor}
                        className="transition-all duration-200 cursor-pointer"
                        opacity={isHovered ? 1 : 0.88}
                        stroke={isHovered ? '#FFFFFF' : 'none'}
                        strokeWidth={isHovered ? 2 : 0}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      />

                      {/* Bar Value on top */}
                      <text
                        x={x + barWidth / 2}
                        y={y - 8}
                        textAnchor="middle"
                        fill="currentColor"
                        className="text-[11px] font-mono font-bold fill-slate-700 dark:fill-slate-200 select-none"
                      >
                        {bar.value >= 0 && bar.type !== 'start' && bar.type !== 'total' ? '+' : ''}
                        {formatRM(bar.value)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Labels under bars */}
            <div className="flex justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {barData.map((bar, idx) => (
                <div
                  key={bar.label}
                  className={`flex-1 text-center px-1 cursor-pointer transition-colors ${
                    hoveredIdx === idx ? 'text-[#00463C] dark:text-[#E6F5C8] font-bold' : 'text-slate-600 dark:text-slate-400'
                  }`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <p className="text-[11px] leading-tight break-words font-medium">
                    {bar.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Active Item Description Callout */}
        {hoveredIdx !== null && (
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-lg p-3 text-xs flex items-center justify-between gap-4">
            <div>
              <span className="font-bold text-slate-900 dark:text-white mr-2">
                {barData[hoveredIdx].label}:
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                {barData[hoveredIdx].desc}
              </span>
            </div>
            <span className="font-mono font-bold text-sm text-[#00463C] dark:text-[#E6F5C8] shrink-0">
              {barData[hoveredIdx].value >= 0 && barData[hoveredIdx].type !== 'start' && barData[hoveredIdx].type !== 'total' ? '+' : ''}
              {formatRM(barData[hoveredIdx].value)}
            </span>
          </div>
        )}
      </div>
    </section>
  );
};
