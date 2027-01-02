import React from 'react';
import { Inputs, Month } from '../engine.ts';
import { SimulationResult } from '../types.ts';
import { formatRM } from '../utils/format.ts';
import { FileSpreadsheet } from 'lucide-react';

interface FiveYearTableProps {
  inputs: Inputs;
  result: SimulationResult;
}

type PeriodSummary = {
  name: string;
  subTitle: string;
  billings: number;
  income: number;
  visitCosts: number;
  patientMarketing: number;
  nurseMarketing: number;
  affiliate: number;
  ftPayroll: number;
  team: number;
  office: number;
  hosting: number;
  other: number;
  oneOff: number;
  net: number;
};

export const FiveYearTable: React.FC<FiveYearTableProps> = ({ inputs, result }) => {
  const months = result.months;

  const preLaunchMonths = months.filter((m) => m.m <= 0);
  const year1Months = months.filter((m) => m.m >= 1 && m.m <= 12);
  const year2Months = months.filter((m) => m.m >= 13 && m.m <= 24);
  const year3Months = months.filter((m) => m.m >= 25 && m.m <= 36);
  const year4Months = months.filter((m) => m.m >= 37 && m.m <= 48);
  const year5Months = months.filter((m) => m.m >= 49 && m.m <= 60);

  const aggregate = (list: Month[], name: string, subTitle: string): PeriodSummary => {
    return {
      name,
      subTitle,
      billings: list.reduce((acc, m) => acc + m.billings, 0),
      income: list.reduce((acc, m) => acc + m.income, 0),
      visitCosts: list.reduce((acc, m) => acc + m.visitCosts, 0),
      patientMarketing: list.reduce((acc, m) => acc + m.patientMarketing, 0),
      nurseMarketing: list.reduce((acc, m) => acc + m.nurseMarketing, 0),
      affiliate: list.reduce((acc, m) => acc + m.affiliate, 0),
      ftPayroll: list.reduce((acc, m) => acc + m.ftPayroll, 0),
      team: list.reduce((acc, m) => acc + m.team, 0),
      office: list.reduce((acc, m) => acc + m.office, 0),
      hosting: list.reduce((acc, m) => acc + m.hosting, 0),
      other: list.reduce((acc, m) => acc + m.other, 0),
      oneOff: list.reduce((acc, m) => acc + m.oneOff, 0),
      net: list.reduce((acc, m) => acc + m.net, 0),
    };
  };

  const preLaunchHasMonths = preLaunchMonths.length > 0;
  const preLaunchSummary = aggregate(
    preLaunchMonths,
    'Before Launch',
    preLaunchHasMonths ? `${preLaunchMonths.length} months setup` : 'Immediate launch'
  );

  const periods: PeriodSummary[] = [
    preLaunchSummary,
    aggregate(year1Months, 'Year 1', 'Months 1 - 12'),
    aggregate(year2Months, 'Year 2', 'Months 13 - 24'),
    aggregate(year3Months, 'Year 3', 'Months 25 - 36'),
    aggregate(year4Months, 'Year 4', 'Months 37 - 48'),
    aggregate(year5Months, 'Year 5', 'Months 49 - 60'),
  ];

  const totalSummary: PeriodSummary = {
    name: 'Total 5-Year Plan',
    subTitle: 'Pre-launch to Month 60',
    billings: periods.reduce((acc, p) => acc + p.billings, 0),
    income: periods.reduce((acc, p) => acc + p.income, 0),
    visitCosts: periods.reduce((acc, p) => acc + p.visitCosts, 0),
    patientMarketing: periods.reduce((acc, p) => acc + p.patientMarketing, 0),
    nurseMarketing: periods.reduce((acc, p) => acc + p.nurseMarketing, 0),
    affiliate: periods.reduce((acc, p) => acc + p.affiliate, 0),
    ftPayroll: periods.reduce((acc, p) => acc + p.ftPayroll, 0),
    team: periods.reduce((acc, p) => acc + p.team, 0),
    office: periods.reduce((acc, p) => acc + p.office, 0),
    hosting: periods.reduce((acc, p) => acc + p.hosting, 0),
    other: periods.reduce((acc, p) => acc + p.other, 0),
    oneOff: periods.reduce((acc, p) => acc + p.oneOff, 0),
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
      desc: 'Platform commissions, dressing product margins & forfeited booking fee share',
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
      label: 'Patient marketing',
      desc: 'Monthly ad spend acquiring new paying patients up to operating ceiling',
      getValue: (p: PeriodSummary) => p.patientMarketing,
      isTotal: false,
    },
    {
      label: 'Nurse recruitment and onboarding',
      desc: 'Direct nurse and doctor job ad acquisition and clinical credential verification',
      getValue: (p: PeriodSummary) => p.nurseMarketing,
      isTotal: false,
    },
    {
      label: 'Partner commission',
      desc: 'Performance tiered commissions paid to recruitment affiliate partners',
      getValue: (p: PeriodSummary) => p.affiliate,
      isTotal: false,
    },
  ];

  if (inputs.ftSalaried) {
    rows.push({
      label: 'Full-time provider salaries',
      desc: 'Fixed salaries and employer on-costs (EPF, SOCSO, EIS) for full-time employed providers',
      getValue: (p: PeriodSummary) => p.ftPayroll,
      isTotal: false,
    });
  }

  rows.push(
    {
      label: 'Core team and extra staff',
      desc: 'Core management team bootstrap pay plus operational hires triggered at visit thresholds',
      getValue: (p: PeriodSummary) => p.team,
      isTotal: false,
    },
    {
      label: 'Office',
      desc: 'Physical office rent and utilities starting from month 25',
      getValue: (p: PeriodSummary) => p.office,
      isTotal: false,
    },
    {
      label: 'Hosting and software',
      desc: 'Published infrastructure hosting (Render / Cloudflare) and clinical software subscriptions',
      getValue: (p: PeriodSummary) => p.hosting,
      isTotal: false,
    },
    {
      label: 'Insurance, accounting and security test (other)',
      desc: 'Corporate insurance, bookkeeping, tax audit, and annual penetration testing',
      getValue: (p: PeriodSummary) => p.other,
      isTotal: false,
    },
    {
      label: 'One-off costs',
      desc: 'Initial platform build, legal agreements, pre-launch security tests & office setup fitout',
      getValue: (p: PeriodSummary) => p.oneOff,
      isTotal: false,
    },
    {
      label: 'Result before tax',
      desc: 'Net operational profit or deficit before corporate taxation',
      getValue: (p: PeriodSummary) => p.net,
      isTotal: true,
    }
  );

  return (
    <section id="pnl" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Five-Year Financial Result (Before Tax)
            </h2>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Complete financial breakdown before corporate tax at today’s prices. Provider payouts are excluded from UNICSMED income.
          </p>
        </div>

        {/* Scrollable Container */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm font-sans border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[13px] text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
                  <th scope="col" className="py-3 px-4 min-w-[240px]">Financial Metric</th>
                  {periods.map((p) => (
                    <th key={p.name} scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                      <div>{p.name}</div>
                      <div className="text-[13px] text-slate-400 font-normal">{p.subTitle}</div>
                    </th>
                  ))}
                  <th scope="col" className="py-3 px-4 text-right whitespace-nowrap bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#DBE2EF] border-l border-[#3F72AF]/30 dark:border-[#3F72AF]/50">
                    <div>{totalSummary.name}</div>
                    <div className="text-[13px] opacity-80 font-normal">{totalSummary.subTitle}</div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums text-[13px] sm:text-sm">
                {rows.map((row) => {
                  return (
                    <tr
                      key={row.label}
                      className={row.isTotal ? 'bg-slate-50/80 dark:bg-slate-800/60 font-bold' : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30'}
                    >
                      <td className="py-3.5 px-4 font-sans font-medium text-slate-900 dark:text-slate-100">
                        <div>{row.label}</div>
                        <div className="text-[13px] text-slate-400 font-normal font-sans">{row.desc}</div>
                      </td>

                      {periods.map((p) => {
                        const val = row.getValue(p);
                        const isNeg = val < -0.0001;
                        return (
                          <td
                            key={p.name}
                            className={`py-3.5 px-4 text-right ${
                              row.isTotal
                                ? isNeg ? 'text-[#B3341F] dark:text-[#FF8B78] font-bold' : 'text-[#3F72AF] dark:text-[#7FA8D9] font-bold'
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
                            className={`py-3.5 px-4 text-right bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30 font-bold ${
                              row.isTotal
                                ? isTotalNeg ? 'text-[#B3341F] dark:text-[#FF8B78]' : 'text-[#112D4E] dark:text-[#7FA8D9]'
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
