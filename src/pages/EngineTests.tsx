import React from 'react';
import { partnerCommission, simulate } from '../engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS } from '../constants/presets.ts';
import { num } from './parts.tsx';

const preset = (id: string) => PRESET_SCENARIOS.find((p) => p.id === id)!.inputs;
// Five-year cash that the calculation must give for each case
const CASES = [
  { name: 'Cautious', inputs: preset('cautious'), cash: -2089173 },
  { name: 'Base case', inputs: BASE_INPUTS, cash: -1110254 },
  { name: 'Ambitious', inputs: preset('ambitious'), cash: 2691616 },
  { name: 'Booking fee RM100', inputs: { ...BASE_INPUTS, bookingFee: 100 }, cash: 798078 },
  { name: 'No subscription', inputs: { ...BASE_INPUTS, subscription: 0 }, cash: -1319347 },
];

export const EngineTests: React.FC = () => {
  const rows = CASES.map((c) => ({ name: `${c.name}: five-year cash`, want: c.cash, got: Math.round(simulate(c.inputs).fiveYearCash) }));
  rows.push({ name: 'Commission: 10 partners, 100 subscribers', want: 750, got: Math.round(partnerCommission(BASE_INPUTS, 10, 100)) });
  const ok = rows.filter((r) => Math.abs(r.got - r.want) <= 1).length;
  return (
    <>
      <h1>{ok} of {rows.length} engine tests pass</h1>
      <section className="bx">
        <table className="tt wide">
          <thead><tr><th>Test</th><th>Expected</th><th>Result</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => {
              const pass = Math.abs(r.got - r.want) <= 1;
              return <tr key={r.name}><td>{r.name}</td><td>RM{num(r.want)}</td><td>RM{num(r.got)}</td><td><span className={pass ? 'tg' : 'tg no'}>{pass ? 'Pass' : 'Fail'}</span></td></tr>;
            })}
          </tbody>
        </table>
      </section>
    </>
  );
};
