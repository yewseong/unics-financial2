import React, { useState } from 'react';
import type { Inputs, Month } from '../engine.ts';
import { partnerGroups, partnerPay, simulate } from '../engine.ts';
import type { RiskResult } from '../types.ts';
import type { PageId } from '../constants/pageInputs.ts';
import { BASE_INPUTS } from '../constants/presets.ts';
import { compareDrivers, moneyRunsOut } from '../utils/driverComparison.ts';
import { checkViabilityTests } from '../utils/viability.ts';
import { at, bookingFeeNeeded, capacity, careRatio, monthlyAverage, patientSplit, payouts, runningCosts, total, visitMargin, yearTotal, YEARS } from '../utils/pageFigures.ts';
import type { Result } from '../utils/pageFigures.ts';
import { MilestonesTable } from '../components/MilestonesTable.tsx';
import { ProviderWorkTable } from '../components/ProviderWorkTable.tsx';
import { FiveYearTable } from '../components/FiveYearTable.tsx';
import { RiskSimulation } from '../components/RiskSimulation.tsx';
import { Bar, Box, CashChart, num, Pairs, rm, Stat, yearRows } from './parts.tsx';
import type { PairRow } from './parts.tsx';
import { MonthChart } from './MonthChart.tsx';
import { ProfitAndLoss } from './ProfitAndLoss.tsx';
import { WorkingsButton } from './WorkingsButton.tsx';

export interface PageProps {
  inputs: Inputs;
  base: Result;
  scenario: Result;
  name: string; // "Cautious case", "Your scenario"
  risk: RiskResult | null;
  baseRisk: RiskResult | null;
  uncertaintyId: string;
  onUncertainty: (id: string) => void;
}

const B = BASE_INPUTS;
const lasts = (m: number | null) => (m === null ? 'All 5 years' : m < 1 ? 'Before launch' : `Month ${m}`);
const profit = (m: number | null) => (m === null ? 'Never' : `Month ${m}`);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const Full: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <details className="full"><summary>See the full table</summary><div>{children}</div></details>
);

const Drivers: React.FC<PageProps> = ({ inputs, name }) => {
  const { base, scenario, rows, others, othersEffect } = compareDrivers(B, inputs);
  const out = moneyRunsOut(scenario, inputs.funding), be = scenario.breakEvenMonth;
  const finding = out !== null
    ? `the money runs out ${out < 1 ? 'before launch' : `in month ${out}`}, ${be === null ? 'with no lasting profit' : be >= out ? `before lasting profit arrives in month ${be}` : `after lasting profit starts in month ${be}`}`
    : be === null ? 'the money lasts, but there is no lasting profit' : `lasting profit from month ${be}, within the money available`;
  const show = (format: string, v: number) =>
    format === 'money' ? rm(v) : format === 'percent' ? `${+v.toFixed(1)}%` : format === 'decimal' ? v.toFixed(1) : num(v);
  const amount = (n: number) => rm(Math.abs(n));
  const care = Array.from({ length: 60 }, (_, i) => careRatio(inputs, scenario, i + 1));
  const card = (group: 'revenue' | 'cost') => rows.filter((r) => r.group === group).map((r) => {
    const max = Math.max(r.base, r.scenario, 1e-9);
    return (
      <div className="dv" key={r.id}>
        <h3>{r.label}</h3>
        <div className="ef">
          {!r.changed ? <span className="mu">Not changed. 10% {r.group === 'revenue' || r.id === 'marketing' ? 'lower' : 'higher'} {Math.abs(r.tenPercentWorse) < 500 ? 'changes little' : `${r.tenPercentWorse < 0 ? 'costs' : 'saves'} ${amount(r.tenPercentWorse)}`}</span>
            : Math.abs(r.effect) < 500 ? <span className="mu">Little effect on its own</span>
            : <b className={r.effect < 0 ? 'bad' : 'good'}>{amount(r.effect)} {r.effect < 0 ? 'less' : 'more'}</b>}
          {r.changed && r.lastingProfitMoved && (
            <span className={r.lastingProfit === null || r.lastingProfit > (base.breakEvenMonth ?? 61) ? 'bad' : 'good'}>
              Lasting profit: {profit(r.lastingProfit).toLowerCase()}
            </span>
          )}
        </div>
        <div className="bars">
          <Bar kind="b" value={r.base} max={max} text={show(r.format, r.base)} />
          <Bar kind="s" value={r.scenario} max={max} text={show(r.format, r.scenario)} />
        </div>
      </div>
    );
  });
  return (
    <>
      <h1>{name}: {finding}</h1>
      <div className="sts">
        <Stat label="Money lasts" value={lasts(out)} base={lasts(moneyRunsOut(base, B.funding))} bad={out !== null} />
        <Stat label="Lasting monthly profit" value={profit(be)} base={profit(base.breakEvenMonth)} bad={be === null} />
        <Stat label="Funding needed" value={rm(scenario.fundingNeeded)} base={rm(base.fundingNeeded)} bad={scenario.fundingNeeded > inputs.funding} />
        <Stat label="Cash after 5 years" value={rm(scenario.fiveYearCash)} base={rm(base.fiveYearCash)} bad={scenario.fiveYearCash < 0} />
        <Stat label="Nurse to patient ratio, month 12" value={careRatio(inputs, scenario, 12).text} base={careRatio(B, base, 12).text} />
      </div>
      <Box title="Active nurses and doctors against active patients" legend={false}>
        <MonthChart label="Active nurses and doctors, and active patients, for 60 months" format={num} axis={num} extra={(m) => `Ratio ${care[m - 1].text}`} series={[
          { label: 'Nurses and doctors', color: 'var(--base)', values: care.map((c) => c.people) },
          { label: 'Patients', color: 'var(--sc)', values: care.map((c) => c.patients) },
        ]} />
        {scenario.lostPct > 5 && <p className="says">{Math.round(scenario.lostPct)}% of visits are lost because there are not enough nurses and doctors.</p>}
        <WorkingsButton inputs={inputs} scenario={scenario} name={name} />
      </Box>
      <div className="two">
        <Box title="Revenue drivers">{card('revenue')}</Box>
        <Box title="Cost drivers">{card('cost')}</Box>
      </div>
      <p className="nt">
        Amounts show the change in five-year cash if only that driver moved from base. Together, drivers can add up to more or less.
        {others.length > 0 && ` ${others.length} other changed setting${others.length > 1 ? 's' : ''}: ${Math.abs(othersEffect) < 500 ? 'little effect' : `${amount(othersEffect)} ${othersEffect < 0 ? 'less' : 'more'}`}.`}
      </p>
    </>
  );
};

const BASE_NEED = bookingFeeNeeded(B);
const FEES = [25, 50, 75, 100, 125, 150];
const cashAt = (s: Inputs, bookingFee: number) => simulate({ ...s, bookingFee }).fiveYearCash;
const BASE_BY_FEE = FEES.map((f) => cashAt(B, f));

const Price: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const need = bookingFeeNeeded(inputs);
  const byFee = FEES.map((f, i): PairRow => [`RM${f}`, BASE_BY_FEE[i], cashAt(inputs, f)]);
  const a = patientSplit(base), c = patientSplit(scenario), m = visitMargin(B, base), n = visitMargin(inputs, scenario);
  const kept = scenario.keptPerVisit, u = scenario.unit;
  const split: PairRow[] = [
    ['Paid directly to the nurse or doctor', a.direct, c.direct],
    ['Their share of the booking fee', a.provider, c.provider],
    ['UNICSMED\u2019s admin charge', a.unicsmed, c.unicsmed],
  ];
  const margin: PairRow[] = [
    ['Admin charge', m.charge, n.charge],
    ['Margin on dressings', m.dressings, n.dressings],
    ['Forfeited booking fees', m.forfeits, n.forfeits],
    ['Payment fees and refunds', m.payment + m.refunds, n.payment + n.refunds],
    ['Messages and insurance', m.messages, n.messages],
    ['UNICSMED keeps', base.keptPerVisit, kept],
  ];
  return (
    <>
      <h1>UNICSMED {kept < 0 ? `loses ${rm(-kept)}` : `keeps ${rm(kept)}`} a visit from a {rm(u.booking)} booking fee</h1>
      <div className="sts">
        <Stat label="Paid online" value={rm(u.booking)} base={rm(base.unit.booking)} />
        <Stat label="Admin charge per nurse visit" value={rm(scenario.kinds.nurse.commission)} base={rm(base.kinds.nurse.commission)} />
        <Stat label="Kept after visit costs" value={rm(kept)} base={rm(base.keptPerVisit)} bad={kept < 0} />
        <Stat label="Booking fee needed to get the money back" value={need === null ? 'Over RM300' : rm(need)} base={BASE_NEED === null ? 'Over RM300' : rm(BASE_NEED)} bad={need === null || need > inputs.bookingFee} />
      </div>
      <Box title={`Where the patient’s ${rm(u.patientPays)} goes`}><Pairs rows={split} format={rm} /></Box>
      <Box title="What UNICSMED makes on a visit"><Pairs rows={margin} format={rm} /></Box>
      <Box title="Cash after 5 years at each booking fee"><Pairs rows={byFee} format={rm} /></Box>
    </>
  );
};

const Patients: React.FC<PageProps> = ({ inputs, base, scenario, name }) => {
  const times = scenario.patientValue / Math.max(1, inputs.patientCost), baseTimes = base.patientValue / B.patientCost;
  return (
    <>
      <h1>Each patient earns {times.toFixed(1)} times what it costs to win one</h1>
      <div className="sts">
        <Stat label="Earned per patient" value={rm(scenario.patientValue)} base={rm(base.patientValue)} bad={scenario.patientValue < 0} />
        <Stat label="Cost per new patient" value={rm(inputs.patientCost)} base={rm(B.patientCost)} />
        <Stat label="Times earned back" value={times.toFixed(1)} base={`${baseTimes.toFixed(1)}, aim for 3`} bad={times < 3} />
      </div>
      <div className="two">
        <Box title="New patients a month"><Pairs rows={yearRows(base, scenario, (r, y) => monthlyAverage(r, 'newPatients', y))} format={num} /></Box>
        <Box title="Visits a month"><Pairs rows={yearRows(base, scenario, (r, y) => monthlyAverage(r, 'visits', y))} format={num} /></Box>
      </div>
      <Box title="Scenario visits against visits needed to break even" legend={false}>
        <div className="need">
          {YEARS.map((y) => {
            const visits = monthlyAverage(scenario, 'visits', y), need = scenario.breakEvenVisits[y - 1];
            return (
              <div key={y}>
                <span>Year {y}</span>
                <b className={need !== null && visits >= need ? 'good' : 'bad'}>{num(visits)}</b>
                <small>{need === null ? 'Cannot break even' : `Needs ${num(need)}`}</small>
              </div>
            );
          })}
        </div>
      </Box>
      <WorkingsButton inputs={inputs} scenario={scenario} name={name} />
      <Full><MilestonesTable result={scenario} /></Full>
    </>
  );
};

const Nurses: React.FC<PageProps> = ({ inputs, base, scenario, name }) => {
  const lost = scenario.lostPct, earns = at(scenario, 12).ftEarnings;
  return (
    <>
      <h1>{lost < 0.05 ? 'Enough nurses and doctors for every visit' : `${lost.toFixed(1)}% of visits are lost because nobody is free`}</h1>
      <div className="sts">
        <Stat label="Visits lost" value={`${Math.abs(lost).toFixed(1)}%`} base={`${Math.abs(base.lostPct).toFixed(1)}%`} bad={lost > 5} />
        <Stat label="Full-time nurse earns, month 12" value={rm(earns)} base={rm(at(base, 12).ftEarnings)} bad={earns < inputs.ftIncome} />
        <Stat label="Subscriptions, 5 years" value={rm(total(scenario, 'subscriptions'))} base={rm(total(base, 'subscriptions'))} />
      </div>
      <Box title="Patients a provider can see" legend={false}>
        <div className="need">
          {capacity(inputs, scenario).map((c) => (
            <div key={c.name}>
              <span>{c.name}</span>
              <b>{num(c.perDay * c.days)} a month</b>
              <small>{c.perDay} a day, {c.days} days. {pct(c.booked)} booked in month 12</small>
            </div>
          ))}
        </div>
      </Box>
      <div className="two">
        <Box title="Nurses working at year end"><Pairs rows={yearRows(base, scenario, (r, y) => at(r, 12 * y).ft + at(r, 12 * y).pt)} format={num} /></Box>
        <Box title="Full-time nurses’ time booked at year end"><Pairs rows={yearRows(base, scenario, (r, y) => at(r, 12 * y).ftBooked)} format={pct} /></Box>
      </div>
      <Box title="Patients for each nurse or doctor">
        <Pairs rows={YEARS.map((y): PairRow => [`Month ${12 * y}`, careRatio(B, base, 12 * y).each, careRatio(inputs, scenario, 12 * y).each])} format={(n) => `1 : ${n.toFixed(1)}`} />
      </Box>
      <WorkingsButton inputs={inputs} scenario={scenario} name={name} />
      <Full><ProviderWorkTable inputs={inputs} result={scenario} /></Full>
    </>
  );
};

// The base commission plan, used with every other scenario setting, so that only the plan differs
const basePlan = (s: Inputs): Inputs => ({
  ...s, commissionPerSubscriber: B.commissionPerSubscriber, tier1Pay: B.tier1Pay, tier2Pay: B.tier2Pay, tier3Pay: B.tier3Pay,
  tier1From: B.tier1From, tier2From: B.tier2From, tier3From: B.tier3From,
});
const Partners: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  if (!inputs.affiliates) return <h1>The partner programme is off</h1>;
  const cost = total(scenario, 'affiliate'), brings = total(scenario, 'partnerSubscribers') * inputs.subscription;
  const baseCost = total(base, 'affiliate'), baseBrings = total(base, 'partnerSubscribers') * B.subscription;
  const m = at(scenario, 60), groups = partnerGroups(inputs, m.partners, m.partnerSubscribers);
  const old = basePlan(inputs);
  const pay: PairRow[] = [...new Set([inputs.tier1From, inputs.tier2From - 1, inputs.tier2From, inputs.tier3From - 1, inputs.tier3From, 100])]
    .filter((n) => n > 0).sort((a, b) => a - b).map((n) => [`${n} subscribers`, partnerPay(old, n).pay, partnerPay(inputs, n).pay]);
  const cash: PairRow[] = [0.2, 0.5, 1, 2].map((n) =>
    [`${n} a month each`, simulate({ ...old, nursesPerPartner: n }).fiveYearCash, simulate({ ...inputs, nursesPerPartner: n }).fiveYearCash]);
  return (
    <>
      <h1>Partners earn {rm(cost)} over five years from the {rm(brings)} their people pay in subscriptions</h1>
      <div className="sts">
        <Stat label="Paid to partners, 5 years" value={rm(cost)} base={rm(baseCost)} />
        <Stat label="Subscriptions from their people" value={rm(brings)} base={rm(baseBrings)} />
        <Stat label="Share of those subscriptions" value={pct(brings ? cost / brings : 0)} base={pct(baseBrings ? baseCost / baseBrings : 0)} />
      </div>
      <Box title="What one partner earns a month"><Pairs rows={pay} format={rm} /></Box>
      <Box title="Cash after 5 years, by nurses each partner brings"><Pairs rows={cash} format={rm} /></Box>
      <p className="nt">Both charts change only the commission plan. Every other setting is the scenario’s.</p>
      <Box title="Scenario partners in month 60" legend={false}>
        <div className="need">
          {(['Most active', 'Middle', 'Least active'] as const).map((n, i) => (
            <div key={n}>
              <span>{n}: {groups[i].count.toFixed(1)} partners</span>
              <b>{rm(groups[i].pay)} a month</b>
              <small>{num(groups[i].each)} subscribers each, {groups[i].tier ? `Tier ${groups[i].tier}` : 'below Tier 1'}</small>
            </div>
          ))}
        </div>
      </Box>
    </>
  );
};

const Payouts: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const [year, setYear] = useState(1);
  const end = at(scenario, 12 * year), baseEnd = at(base, 12 * year), p = payouts(end), b = payouts(baseEnd);
  const rows = scenario.months.filter((m) => m.m > 12 * (year - 1) && m.m <= 12 * year);
  const sum = (k: keyof ReturnType<typeof payouts>) => rows.reduce((a, m) => a + payouts(m)[k], 0);
  const k = scenario.kinds;
  const people = [
    { name: 'Full-time nurse', visits: end.ft > 0 ? end.ftVisits / end.ft : 0, unit: k.nurse, earns: end.ftEarnings },
    { name: 'Part-time nurse', visits: end.pt > 0 ? end.ptVisits / end.pt : 0, unit: k.nurse, earns: end.ptEarnings },
    { name: 'Doctor', visits: end.doctors > 0 ? end.docVisits / end.doctors : 0, unit: k.doctor, earns: end.docEarnings },
  ];
  return (
    <>
      <h1>In month {12 * year}, UNICSMED pays out {rm(p.all)} to nurses, doctors and partners</h1>
      <div className="sts">
        <Stat label="To nurses" value={rm(p.ft + p.pt)} base={rm(b.ft + b.pt)} />
        <Stat label="To doctors" value={rm(p.doctors)} base={rm(b.doctors)} />
        <Stat label="To partners" value={rm(p.partners)} base={rm(b.partners)} />
        <Stat label="All payouts" value={rm(p.all)} base={rm(b.all)} />
      </div>
      <div className="years" role="group" aria-label="Year shown">
        {YEARS.map((y) => <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>Year {y}</button>)}
      </div>
      <Box title={`What UNICSMED pays out each month, year ${year}`} legend={false}>
        <div className="wrap">
          <table className="tt pay">
            <thead><tr><th>Month</th><th>Full-time nurses</th><th>Part-time nurses</th><th>Doctors</th><th>Partners</th><th>Total</th></tr></thead>
            <tbody>
              {rows.map((m) => {
                const x = payouts(m);
                return <tr key={m.m}><td>{m.m}</td>{[x.ft, x.pt, x.doctors, x.partners, x.all].map((v, i) => <td key={i}>RM{num(v)}</td>)}</tr>;
              })}
              <tr><td>Year {year}</td>{(['ft', 'pt', 'doctors', 'partners', 'all'] as const).map((c) => <td key={c}>RM{num(sum(c))}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </Box>
      <Box title={`What each one receives on average in month ${12 * year}`} legend={false}>
        <div className="wrap">
          <table className="tt pay">
            <thead><tr><th>Who</th><th>Visits</th><th>Direct from patients</th><th>From UNICSMED</th><th>Subscription</th><th>Earns</th></tr></thead>
            <tbody>
              {people.map((x) => (
                <tr key={x.name}>
                  <td>{x.name}</td><td>{num(x.visits)}</td><td>RM{num(x.visits * (x.unit.direct - inputs.consumables))}</td><td>RM{num(x.visits * x.unit.payout)}</td>
                  <td>{'\u2212'}RM{num(inputs.subscription)}</td><td>{x.earns < 0 ? '\u2212' : ''}RM{num(Math.abs(x.earns))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Box>
      <p className="nt">Nurses and doctors get their share of each booking fee. Money for dressings is left out of their earnings.</p>
    </>
  );
};

const COST_TYPES: [keyof Month, string][] = [
  ['team', 'Team and extra staff'], ['patientMarketing', 'Patient marketing'], ['affiliate', 'Partner commission'],
  ['other', 'Insurance, accounting, security'], ['office', 'Office'], ['nurseMarketing', 'Nurse recruitment'], ['hosting', 'Hosting and software'],
];
const Costs: React.FC<PageProps> = ({ base, scenario }) => {
  const y1 = runningCosts(scenario, 1), y3 = runningCosts(scenario, 3), need = scenario.breakEvenVisits[2], baseNeed = base.breakEvenVisits[2];
  const types = COST_TYPES.map(([key, label]): PairRow => [label, total(base, key), total(scenario, key)])
    .filter((r) => r[1] || r[2]).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <h1>Running costs {y3 >= y1 ? 'rise' : 'fall'} from {rm(y1)} a month in year 1 to {rm(y3)} in year 3</h1>
      <div className="sts">
        <Stat label="Running costs a month, year 1" value={rm(y1)} base={rm(runningCosts(base, 1))} />
        <Stat label="Running costs a month, year 3" value={rm(y3)} base={rm(runningCosts(base, 3))} />
        <Stat label="Visits a month to break even, year 3" value={need === null ? 'Cannot' : num(need)} base={baseNeed === null ? 'Cannot' : num(baseNeed)} bad={need === null} />
      </div>
      <div className="two">
        <Box title="Running costs a month"><Pairs rows={yearRows(base, scenario, runningCosts)} format={rm} /></Box>
        <Box title="Five-year total by type"><Pairs rows={types} format={rm} /></Box>
      </div>
    </>
  );
};

const Cash: React.FC<PageProps> = ({ inputs, base, scenario }) => {
  const out = moneyRunsOut(scenario, inputs.funding), gap = inputs.funding - scenario.fundingNeeded;
  const rows: PairRow[] = [['Before launch', total(base, 'net', -99, 0), total(scenario, 'net', -99, 0)], ...yearRows(base, scenario, (r, y) => yearTotal(r, 'net', y))];
  return (
    <>
      <h1>{rm(inputs.funding)} {gap >= 0 ? `covers the plan, with ${rm(gap)} to spare` : `falls short by ${rm(-gap)}`}</h1>
      <div className="sts">
        <Stat label="Funding needed" value={rm(scenario.fundingNeeded)} base={rm(base.fundingNeeded)} bad={gap < 0} />
        <Stat label="Money lasts" value={lasts(out)} base={lasts(moneyRunsOut(base, B.funding))} bad={out !== null} />
        <Stat label="Money back" value={scenario.paybackMonth === null ? 'Not in 5 years' : `Month ${scenario.paybackMonth}`} base={base.paybackMonth === null ? 'Not in 5 years' : `Month ${base.paybackMonth}`} bad={scenario.paybackMonth === null} />
      </div>
      <Box title="Cash over five years"><CashChart base={base} scenario={scenario} inputs={inputs} /></Box>
      <Box title="Result each year, before tax"><Pairs rows={rows} format={rm} /></Box>
      <Full><FiveYearTable inputs={inputs} result={scenario} /></Full>
    </>
  );
};

const Verdict: React.FC<PageProps> = ({ inputs, base, scenario, risk, baseRisk, uncertaintyId, onUncertainty }) => {
  const s = checkViabilityTests(inputs, scenario), b = checkViabilityTests(B, base);
  const names = ['Each visit makes money', 'A patient earns 3 times its cost', 'Lasting profit by month 36', 'Funding covers the lowest point',
    `Beats ${inputs.requiredReturnPct}% a year`, 'Providers are paid enough', 'Full-time nurses can earn a living', 'Enough providers'];
  const chance = (r: RiskResult | null) => r?.positiveChanceText.split(' chance')[0] ?? 'Calculating';
  const tag = (ok: boolean) => <td><span className={ok ? 'tg' : 'tg no'}>{ok ? 'Pass' : 'Fail'}</span></td>;
  return (
    <>
      <h1>{s.verdict}: {s.passCount} of 8 tests pass</h1>
      <div className="sts">
        <Stat label="Scenario verdict" value={s.verdict} base={b.verdict} bad={s.verdict === 'Not viable as set'} />
        <Stat label="Chance of getting the money back" value={chance(risk)} base={chance(baseRisk)} bad={risk !== null && risk.positiveChance < 50} />
        <Stat label="Tests passed" value={`${s.passCount} of 8`} base={`${b.passCount} of 8`} bad={!s.allPassed} />
      </div>
      <Box title="The eight tests" legend={false}>
        <table className="tt">
          <thead><tr><th>Test</th><th>Base</th><th>Scenario</th></tr></thead>
          <tbody>{names.map((n, i) => <tr key={n}><td>{n}</td>{tag(b.allTests[i].passed)}{tag(s.allTests[i].passed)}</tr>)}</tbody>
        </table>
      </Box>
      <Box title="Ask a lawyer before spending" legend={false}>
        <ul>
          <li>Does UNICSMED need a licence under Act 586?</li>
          <li>Can freelance nurses hold a valid practising certificate?</li>
          <li>Does paying partners to recruit need an agency licence?</li>
        </ul>
      </Box>
      <details className="full"><summary>See the range</summary>
        <div><RiskSimulation riskData={risk} uncertaintyId={uncertaintyId} onChangeUncertainty={onUncertainty} /></div>
      </details>
    </>
  );
};

export const PAGES: { id: PageId; tab: string; panel: string; Page: React.FC<PageProps> }[] = [
  { id: 'drivers', tab: 'Profit drivers', panel: 'Key variables', Page: Drivers },
  { id: 'price', tab: 'Price', panel: 'Price variables', Page: Price },
  { id: 'patients', tab: 'Patients', panel: 'Patient variables', Page: Patients },
  { id: 'nurses', tab: 'Nurses', panel: 'Nurse variables', Page: Nurses },
  { id: 'partners', tab: 'Partners', panel: 'Commission plan', Page: Partners },
  { id: 'payouts', tab: 'Payouts', panel: 'Payout variables', Page: Payouts },
  { id: 'costs', tab: 'Costs', panel: 'Cost variables', Page: Costs },
  { id: 'pnl', tab: 'Profit and loss', panel: 'Key variables', Page: ProfitAndLoss },
  { id: 'cash', tab: 'Cash', panel: 'Funding variables', Page: Cash },
  { id: 'verdict', tab: 'Verdict', panel: 'Pass marks', Page: Verdict },
];
