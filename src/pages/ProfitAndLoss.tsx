import React, { useMemo, useState } from 'react';
import type { PageProps } from './pages.tsx';
import { LINES, monthAmounts, yearAmounts, downloadProfitAndLoss } from '../utils/profitAndLoss.ts';
import { downloadDirectCosts } from '../utils/directCosts.ts';
import { MonthChart, shortMoney } from './MonthChart.tsx';
import { Box, num, rm, Stat } from './parts.tsx';

const money = (n: number) => (Math.abs(n) < 0.5 ? '0' : `${n < 0 ? '\u2212' : ''}${num(Math.abs(n))}`);

export const ProfitAndLoss: React.FC<PageProps> = ({ inputs, base, scenario, name }) => {
  const [says, setSays] = useState('');
  const months = useMemo(() => scenario.months.filter((m) => m.m >= 1).map((m) => monthAmounts(inputs, scenario, m)), [inputs, scenario]);
  const years = useMemo(() => yearAmounts(inputs, scenario), [inputs, scenario]);
  const end = years[6].amounts, baseTotal = base.fiveYearCash;
  const baseRevenue = base.months.reduce((a, m) => a + m.income, 0);
  const download = async (make: typeof downloadProfitAndLoss) => {
    setSays('');
    try { await make(inputs, scenario, name); } catch { setSays('The spreadsheet could not be made. Please try again.'); }
  };
  return (
    <>
      <h1>{name}: {rm(end.revenue)} revenue leaves {end.result < 0 ? `a ${rm(-end.result)} loss` : `${rm(end.result)} net income`} over five years</h1>
      <div className="sts">
        <Stat label="Revenue, 5 years" value={rm(end.revenue)} base={rm(baseRevenue)} />
        <Stat label="All costs, 5 years" value={rm(end.revenue - end.result)} base={rm(baseRevenue - baseTotal)} />
        <Stat label="Net income, 5 years" value={rm(end.result)} base={rm(baseTotal)} bad={end.result < 0} />
      </div>
      <Box title="Revenue, costs and net income each month" legend={false}>
        <MonthChart label="Revenue by source, all costs and net income for 60 months" format={rm} axis={shortMoney} series={[
          { label: 'Admin charge', color: 'var(--r1)', area: true, values: months.map((a) => a.charge) },
          { label: 'Subscriptions', color: 'var(--r2)', area: true, values: months.map((a) => a.subscriptions) },
          { label: 'Dressings and forfeited fees', color: 'var(--r3)', area: true, values: months.map((a) => a.dressings + a.forfeits) },
          { label: 'All costs', color: 'var(--bad)', values: months.map((a) => a.revenue - a.result) },
          { label: 'Net income', color: 'var(--sc)', values: months.map((a) => a.result) },
        ]} />
      </Box>
      <section className="bx">
        <header><h2>Five-year profit and loss, RM</h2></header>
        <div className="wk two-btn">
          <button type="button" className="btn" onClick={() => download(downloadProfitAndLoss)}>Download spreadsheet</button>
          <button type="button" className="btn" onClick={() => download(downloadDirectCosts)}>Download direct costs</button>
        </div>
        {says && <p role="status" className="says">{says}</p>}
        <div className="wrap">
          <table className="tt pay pnl">
            <thead><tr><th><span className="sr">Line</span></th>{years.map((y) => <th key={y.name}>{y.name}</th>)}</tr></thead>
            <tbody>
              {LINES.map((l) => (
                <React.Fragment key={l.id}>
                  {l.heading && <tr className="hdg"><td colSpan={8}>{l.heading}</td></tr>}
                  <tr className={l.kind}><td>{l.label}</td>{years.map((y) => <td key={y.name} className={y.amounts[l.id] < -0.5 ? 'bad' : ''}>{money(y.amounts[l.id])}</td>)}</tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="nt">Before company tax. Build and setup costs are counted when paid. Visit fees go directly to nurses, so they are not UNICSMED revenue.</p>
    </>
  );
};
