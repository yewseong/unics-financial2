import React from 'react';
import { Inputs } from '../engine.ts';
import { SimulationResult } from '../types.ts';
import { formatRM } from '../utils/format.ts';
import { Users, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ProviderWorkTableProps {
  inputs: Inputs;
  result: SimulationResult;
}

const MILESTONE_MONTHS = [3, 6, 12, 24, 36, 60];

export const ProviderWorkTable: React.FC<ProviderWorkTableProps> = ({ inputs, result }) => {
  const rows = MILESTONE_MONTHS.map((mNum) => {
    const row = result.months.find((m) => m.m === mNum);
    return row || null;
  }).filter(Boolean) as (typeof result.months)[0][];

  const anyLost = rows.some(
    (r) => r.lostOfficeHours + r.lostAfterHours + r.lostDoctor > 0.5
  );

  return (
    <section id="provider-work" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Is there enough work for each kind of provider?
              </h2>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Provider workload utilization, monthly earnings, and capacity bottlenecks across full-timers, part-time nurses, and doctors.
            </p>
          </div>

          {anyLost ? (
            <div className="flex items-center gap-1.5 text-[13px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-900/60">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Visits are lost due to provider supply caps in some months</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[13px] text-[#112D4E] dark:text-[#DBE2EF] bg-[#DBE2EF] dark:bg-[#112D4E] px-3 py-1.5 rounded-lg border border-[#3F72AF]/40 dark:border-[#3F72AF]/60">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#3F72AF] dark:text-[#7FA8D9]" />
              <span>Provider capacity satisfies 100% of patient visit demand</span>
            </div>
          )}
        </div>

        {/* Scrollable Table Box */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-sans border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[13px] text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
                  <th scope="col" className="py-3 px-4 whitespace-nowrap">Month</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Full-time Staff</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">FT Booked %</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">FT Monthly Earnings</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Part-time Nurses</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">PT Booked %</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Doctors</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Doc Booked %</th>
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">Visits Lost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                {rows.map((row) => {
                  const ftBookedPct = Math.round(row.ftBooked * 100);
                  const ptBookedPct = Math.round(row.ptBooked * 100);
                  const docBookedPct = Math.round(row.docBooked * 100);
                  const visitsLost = Math.round(row.lostOfficeHours + row.lostAfterHours + row.lostDoctor);

                  return (
                    <tr
                      key={row.m}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-sans font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        Month {row.m} {row.m === 12 ? '(Year 1)' : row.m === 24 ? '(Year 2)' : row.m === 36 ? '(Year 3)' : row.m === 60 ? '(Year 5)' : ''}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {row.ft.toFixed(1)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className={ftBookedPct >= 95 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-700 dark:text-slate-300'}>
                          {ftBookedPct}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-slate-900 dark:text-slate-100">
                        {formatRM(row.ftEarnings)}
                        {inputs.ftSalaried && (
                          <span className="text-[13px] text-slate-400 font-sans ml-1">(salary)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {row.pt.toFixed(1)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className={ptBookedPct >= 95 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-700 dark:text-slate-300'}>
                          {ptBookedPct}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {row.doctors.toFixed(1)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className={docBookedPct >= 95 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-700 dark:text-slate-300'}>
                          {docBookedPct}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {visitsLost > 0 ? (
                          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold font-sans text-[13px]">
                            {visitsLost} lost
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 font-sans text-[13px]">
                            None (0)
                          </span>
                        )}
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
