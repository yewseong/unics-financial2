import React from 'react';
import { SimulationResult } from '../types.ts';
import { Month } from '../engine.ts';
import { formatRM } from '../utils/format.ts';
import { FileSpreadsheet } from 'lucide-react';

interface FiveYearTableProps {
  result: SimulationResult;
}

type PeriodSummary = {
  name: string;
  subTitle: string;
  billings: number;
  income: number;
  visitCosts: number;
  marketing: number;
  fixedAndOneOff: number;
  net: number;
};

export const FiveYearTable: React.FC<FiveYearTableProps> = ({ result }) => {
  const months = result.months;

  // Filter months by period
  const preLaunchMonths = months.filter((m) => m.m <= 0);
  const year1Months = months.filter((m) => m.m >= 1 && m.m <= 12);
  const year2Months = months.filter((m) => m.m >= 13 && m.m <= 24);
  const year3Months = months.filter((m) => m.m >= 25 && m.m <= 36);
  const year4Months = months.filter((m) => m.m >= 37 && m.m <= 48);
  const year5Months = months.filter((m) => m.m >= 49 && m.m <= 60);

  const aggregate = (list: Month[], name: string, subTitle: string, forcedOneOff: number = 0): PeriodSummary => {
    const billings = list.reduce((acc, m) => acc + m.billings, 0);
    const income = list.reduce((acc, m) => acc + m.income, 0);
    const visitCosts = list.reduce((acc, m) => acc + m.visitCosts, 0);
    const marketing = list.reduce((acc, m) => acc + m.marketing, 0);
    const fixed = list.reduce((acc, m) => acc + m.fixed, 0) + forcedOneOff;
    const net = list.reduce((acc, m) => acc + m.net, 0) - forcedOneOff;

    return {
      name,
      subTitle,
      billings,
      income,
      visitCosts,
      marketing,
      fixedAndOneOff: fixed,
      net,
    };
  };

  // If there are no pre-launch months, still show one-off costs there as specified
  const preLaunchHasMonths = preLaunchMonths.length > 0;
  const preLaunchSummary = aggregate(
    preLaunchMonths,
    'Before Launch',
    preLaunchHasMonths ? `${preLaunchMonths.length} months setup` : 'Immediate launch',
    preLaunchHasMonths ? 0 : result.oneOff
  );

  const periods: PeriodSummary[] = [
    preLaunchSummary,
    aggregate(year1Months, 'Year 1', 'Months 1 - 12'),
    aggregate(year2Months, 'Year 2', 'Months 13 - 24'),
    aggregate(year3Months, 'Year 3', 'Months 25 - 36'),
    aggregate(year4Months, 'Year 4', 'Months 37 - 48'),
    aggregate(year5Months, 'Year 5', 'Months 49 - 60'),
  ];

  // Total 5-year sum (Pre-launch + Years 1-5)
  const totalSummary: PeriodSummary = {
    name: 'Total 5-Year Plan',
    subTitle: 'Pre-launch to Month 60',
    billings: periods.reduce((acc, p) => acc + p.billings, 0),
    income: periods.reduce((acc, p) => acc + p.income, 0),
    visitCosts: periods.reduce((acc, p) => acc + p.visitCosts, 0),
    marketing: periods.reduce((acc, p) => acc + p.marketing, 0),
    fixedAndOneOff: periods.reduce((acc, p) => acc + p.fixedAndOneOff, 0),
    net: periods.reduce((acc, p) => acc + p.net, 0),
  };

  const rows = [
    {
      label: 'Paid by patients',
      desc: 'Gross billings collected from patients across all visit tiers',
      getValue: (p: PeriodSummary) => p.billings,
      isTotal: false,
    },
    {
      label: 'UNICSMED income',
      desc: 'Platform commissions, dressing product margins & forfeited fee share',
      getValue: (p: PeriodSummary) => p.income,
      isTotal: false,
      highlight: true,
    },
    {
      label: 'Visit costs',
      desc: 'Gateway transaction charges, customer care, messages & insurance reserves',
      getValue: (p: PeriodSummary) => p.visitCosts,
      isTotal: false,
    },
    {
      label: 'Marketing & nurse onboarding',
      desc: 'Patient acquisition campaigns and nurse verification ID checks',
      getValue: (p: PeriodSummary) => p.marketing,
      isTotal: false,
    },
    {
      label: 'Fixed & one-off costs',
      desc: 'Core team salaries, cloud servers, penetration testing & build investment',
      getValue: (p: PeriodSummary) => p.fixedAndOneOff,
      isTotal: false,
    },
    {
      label: 'Result before tax',
      desc: 'Net operational profit or deficit before corporate taxation',
      getValue: (p: PeriodSummary) => p.net,
      isTotal: true,
    },
  ];

  return (
    <section id="pnl" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Five-Year Financial Result (Before Tax)
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Complete financial breakdown before corporate tax at today’s prices. Nurse payouts are excluded from UNICSMED income.
          </p>
        </div>

        {/* Scrollable Container */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-sans border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
                  <th scope="col" className="py-3 px-4 min-w-[200px]">Financial Metric</th>
                  {periods.map((p) => (
                    <th key={p.name} scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                      <div>{p.name}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{p.subTitle}</div>
                    </th>
                  ))}
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap bg-emerald-50/50 dark:bg-emerald-950/40 text-[#00463C] dark:text-[#E6F5C8]">
                    <div>{totalSummary.name}</div>
                    <div className="text-[10px] opacity-80 font-normal">{totalSummary.subTitle}</div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums text-xs sm:text-sm">
                {rows.map((row) => {
                  return (
                    <tr
                      key={row.label}
                      className={row.isTotal ? 'bg-slate-50/80 dark:bg-slate-800/60 font-bold' : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30'}
                    >
                      <td className="py-3.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                        <div>{row.label}</div>
                        <div className="text-[10px] text-slate-400 font-normal font-sans">{row.desc}</div>
                      </td>

                      {periods.map((p) => {
                        const val = row.getValue(p);
                        const isNeg = val < -0.0001;
                        return (
                          <td
                            key={p.name}
                            className={`py-3.5 px-4 text-right ${
                              row.isTotal
                                ? isNeg ? 'text-[#FF6F59] font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {formatRM(val)}
                          </td>
                        );
                      })}

                      {/* Cumulative Total column */}
                      {(() => {
                        const totalVal = row.getValue(totalSummary);
                        const isTotalNeg = totalVal < -0.0001;
                        return (
                          <td
                            className={`py-3.5 px-4 text-right bg-emerald-50/30 dark:bg-emerald-950/20 font-bold ${
                              row.isTotal
                                ? isTotalNeg ? 'text-[#FF6F59]' : 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {formatRM(totalVal)}
                          </td>
                        );
                      })()}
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
