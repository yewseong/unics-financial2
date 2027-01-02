import React from 'react';
import { SimulationResult } from '../types.ts';
import { formatRM, formatNumber } from '../utils/format.ts';
import { CalendarCheck } from 'lucide-react';

interface MilestonesTableProps {
  result: SimulationResult;
}

const MILESTONE_MONTHS = [3, 6, 12, 24, 36, 60];

export const MilestonesTable: React.FC<MilestonesTableProps> = ({ result }) => {
  const milestoneRows = MILESTONE_MONTHS.map((mNum) => {
    const row = result.months.find((m) => m.m === mNum);
    return row || null;
  }).filter(Boolean) as (typeof result.months)[0][];

  return (
    <section id="milestones" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Operating Milestones
              </h2>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Key operational snapshot at Month 3, 6, 12, 24, 36, and 60 after commercial launch.
            </p>
          </div>
        </div>

        {/* Scrollable Table Box */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-sans border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[13px] text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Month</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">New Patients</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Visits</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Extra Staff (Hires)</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Hosting</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Monthly Net</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Cumulative Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                {milestoneRows.map((row) => {
                  const isProfitable = row.net >= 0;
                  const isCashPositive = row.cumulative >= 0;

                  return (
                    <tr
                      key={row.m}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-sans font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        Month {row.m} {row.m === 12 ? '(Year 1)' : row.m === 24 ? '(Year 2)' : row.m === 36 ? '(Year 3)' : row.m === 60 ? '(Year 5)' : ''}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {formatNumber(Math.round(row.newPatients))}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-slate-900 dark:text-slate-100">
                        {formatNumber(Math.round(row.visits))}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {row.hires}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {formatRM(row.hosting)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold">
                        <span className={isProfitable ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}>
                          {formatRM(row.net)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold">
                        <span className={isCashPositive ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}>
                          {formatRM(row.cumulative)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
