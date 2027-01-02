import React, { useState } from 'react';
import type { Inputs } from '../engine.ts';
import { simulate } from '../engine.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { formatRM } from '../utils/format.ts';
import { PairedBars, PairedBarRow } from '../components/PairedBars.tsx';
import { ProviderWorkTable } from '../components/ProviderWorkTable.tsx';
import type { PageId } from '../constants/pageInputs.ts';

interface NursesPageProps {
  inputs: Inputs;
  onNavigate: (page: PageId) => void;
  onOpenMobileVariables: () => void;
}

const atM = (res: ReturnType<typeof simulate>, m: number) => res.months.find((x) => x.m === m) || res.months[res.months.length - 1];

export const NursesPage: React.FC<NursesPageProps> = ({ inputs, onNavigate, onOpenMobileVariables }) => {
  const result = simulate(inputs);
  const baseResult = simulate(BASE_INPUTS);
  const [showFullTable, setShowFullTable] = useState(false);

  const lostPct = result.lostPct || 0;
  const baseLostPct = baseResult.lostPct || 0;

  const headline = `Enough nurses and doctors for every visit, or ${lostPct.toFixed(1)}% of visits are lost because nobody is free`;

  const m12 = atM(result, 12);
  const baseM12 = atM(baseResult, 12);

  const totalVisits5Yr = result.months.reduce((a, m) => a + m.visits, 0);
  const baseTotalVisits5Yr = baseResult.months.reduce((a, m) => a + m.visits, 0);

  const commTotal = totalVisits5Yr * result.affiliatePerVisit;
  const baseCommTotal = baseTotalVisits5Yr * baseResult.affiliatePerVisit;

  const m12Yr = atM(result, 12);
  const m36Yr = atM(result, 36);
  const m60Yr = atM(result, 60);

  const baseM12Yr = atM(baseResult, 12);
  const baseM36Yr = atM(baseResult, 36);
  const baseM60Yr = atM(baseResult, 60);

  const nurseRows: PairedBarRow[] = [
    { label: 'Year 1 nurses (Month 12)', base: baseM12Yr.ft + baseM12Yr.pt + baseM12Yr.doctors, scenario: m12Yr.ft + m12Yr.pt + m12Yr.doctors },
    { label: 'Year 3 nurses (Month 36)', base: baseM36Yr.ft + baseM36Yr.pt + baseM36Yr.doctors, scenario: m36Yr.ft + m36Yr.pt + m36Yr.doctors },
    { label: 'Year 5 nurses (Month 60)', base: baseM60Yr.ft + baseM60Yr.pt + baseM60Yr.doctors, scenario: m60Yr.ft + m60Yr.pt + m60Yr.doctors },
  ];

  const ftBookRate12 = m12Yr.ft > 0 ? (m12Yr.ftBooked / (m12Yr.ft * 160)) * 100 : 0;
  const baseFtBookRate12 = baseM12Yr.ft > 0 ? (baseM12Yr.ftBooked / (baseM12Yr.ft * 160)) * 100 : 0;
  const ftBookRate36 = m36Yr.ft > 0 ? (m36Yr.ftBooked / (m36Yr.ft * 160)) * 100 : 0;
  const baseFtBookRate36 = baseM36Yr.ft > 0 ? (baseM36Yr.ftBooked / (baseM36Yr.ft * 160)) * 100 : 0;

  const timeBookedRows: PairedBarRow[] = [
    { label: 'Month 12 FT time booked (%)', base: baseFtBookRate12, scenario: ftBookRate12, format: 'percent' },
    { label: 'Month 36 FT time booked (%)', base: baseFtBookRate36, scenario: ftBookRate36, format: 'percent' },
  ];

  const commissionRows: PairedBarRow[] = [
    { label: 'Bronze tier per booking', base: baseResult.affiliatePerVisit, scenario: result.affiliatePerVisit, format: 'money' },
    { label: 'Silver tier per booking', base: baseResult.affiliatePerVisit * 1.5, scenario: result.affiliatePerVisit * 1.5, format: 'money' },
    { label: 'Gold tier per booking', base: baseResult.affiliatePerVisit * 2.0, scenario: result.affiliatePerVisit * 2.0, format: 'money' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-slate-800 dark:text-slate-100">
      <div className="flex items-center justify-between lg:hidden bg-[#DBE2EF] dark:bg-slate-800 p-3 rounded-lg">
        <span className="text-sm font-bold">Parameters panel</span>
        <button
          onClick={onOpenMobileVariables}
          className="px-3 py-1 bg-[#3F72AF] text-white rounded text-xs font-semibold"
        >
          Change parameters
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-2 text-[#112D4E] dark:text-white">
          {headline}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Nurse capacity, full-time earnings, and partner recruitment commissions.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Visits lost</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {lostPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {baseLostPct.toFixed(1)}%</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Full-timer earns, month 12</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(m12.ftEarnings)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseM12.ftEarnings)}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Partner commission, 5 years</div>
          <div className="text-xl font-bold mt-1 font-mono text-[#112D4E] dark:text-white">
            {formatRM(commTotal)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Base: {formatRM(baseCommTotal)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Nurses working at year end</h3>
          <PairedBars rows={nurseRows} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Full-timers&apos; time booked</h3>
          <PairedBars rows={timeBookedRows} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Partner earnings per booking</h3>
          <PairedBars rows={commissionRows} />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#112D4E] dark:text-white">Provider workload table</h3>
            <p className="text-xs text-slate-500">View complete nurse & doctor scheduling and earnings breakdown.</p>
          </div>
          <button
            onClick={() => setShowFullTable(!showFullTable)}
            className="px-4 py-2 bg-[#3F72AF]/10 hover:bg-[#3F72AF]/20 text-[#112D4E] dark:text-[#DBE2EF] font-semibold rounded-lg text-xs transition-colors"
          >
            {showFullTable ? 'Hide full table' : 'See the full table'}
          </button>
        </div>

        {showFullTable && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <ProviderWorkTable result={result} inputs={inputs} />
          </div>
        )}
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={() => onNavigate('costs')}
          className="px-6 py-2.5 bg-[#112D4E] hover:bg-[#112D4E]/90 text-white rounded-lg font-semibold text-sm transition-colors shadow"
        >
          Next: Costs →
        </button>
      </div>
    </div>
  );
};
