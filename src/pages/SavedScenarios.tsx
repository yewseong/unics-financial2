import React, { useMemo, useState } from 'react';
import type { Inputs } from '../engine.ts';
import { simulate } from '../engine.ts';
import type { AssumptionsMetadataMap, SavedScenario } from '../types.ts';
import type { Team } from '../team.ts';
import { explain } from '../team.ts';
import { BASE_INPUTS, INPUT_CATEGORIES } from '../constants/presets.ts';
import { moneyRunsOut } from '../utils/driverComparison.ts';
import { careRatio } from '../utils/pageFigures.ts';
import { sanitizeInputs } from '../utils/storage.ts';
import { checkViabilityTests } from '../utils/viability.ts';
import { rm } from './parts.tsx';

interface Item { id: string; name: string; note: string; by: string; when: number; inputs: Inputs; metadata?: AssumptionsMetadataMap; shared: boolean; canDelete: boolean }
interface Props {
  inputs: Inputs;
  metadata: AssumptionsMetadataMap;
  team: Team;
  onAccount: () => void;
  device: SavedScenario[]; // saved in this browser only
  onDevice: (next: SavedScenario[]) => void;
  onLoad: (s: { inputs: Inputs; metadata?: AssumptionsMetadataMap }) => void;
}
const month = (m: number | null, none: string) => (m === null ? none : m < 1 ? 'Before launch' : `Month ${m}`);
const DEFS = INPUT_CATEGORIES.flatMap((c) => [
  ...c.fields.map((f) => ({ key: f.key, label: `${c.title}: ${f.label}`, show: (v: unknown) => (f.unit === 'RM' ? rm(Number(v)) : `${v}${f.unit === '%' ? '%' : ''}`) })),
  ...(c.choices ?? []).map((f) => ({ key: f.key, label: `${c.title}: ${f.label}`, show: (v: unknown) => f.options.find((o) => o.value === v)?.label ?? '' })),
]);
const figures = (s: Inputs) => {
  const r = simulate(s);
  return [
    ['Booking fee and admin charge', `${rm(s.bookingFee)} at ${s.adminChargePct}%`],
    ['Money lasts', month(moneyRunsOut(r, s.funding), 'All 5 years')],
    ['Lasting monthly profit', month(r.breakEvenMonth, 'Never')],
    ['Funding needed', rm(r.fundingNeeded)],
    ['Cash after 5 years', rm(r.fiveYearCash)],
    ['Nurse to patient ratio, month 12', careRatio(s, r, 12).text],
    ['Verdict', checkViabilityTests(s, r).verdict],
  ];
};

export const SavedScenarios: React.FC<Props> = ({ inputs, metadata, team, onAccount, device, onDevice, onLoad }) => {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [asking, setAsking] = useState('');
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState('');
  const shared = team.status === 'member';

  const items = useMemo<Item[]>(() => [
    ...team.scenarios.map((s) => ({ ...s, inputs: sanitizeInputs(s.inputs).inputs, shared: true, canDelete: team.isOwner || s.uid === team.user?.uid })),
    ...device.map((s) => ({ id: s.id, name: s.name, note: s.note ?? '', by: '', when: s.timestamp, inputs: s.inputs, metadata: s.metadata, shared: false, canDelete: true })),
  ], [team.scenarios, team.isOwner, team.user, device]);
  const cards = useMemo(() => items.map((s) => ({ ...s, figures: figures(s.inputs) })), [items]);

  const run = async (job: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setSays('');
    try { await job(); setSays(done); setBusy(false); return true; } catch (e) { setSays(explain(e)); setBusy(false); return false; }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = { name: name.trim(), note: note.trim(), inputs, metadata };
    if (!s.name) return;
    if (shared) { if (!(await run(() => team.save(s), `Saved \u201c${s.name}\u201d for the team.`))) return; }
    else { onDevice([{ ...s, id: `sc_${Date.now()}`, timestamp: Date.now() }, ...device]); setSays(`Saved \u201c${s.name}\u201d on this device only.`); }
    setName('');
    setNote('');
  };
  const share = (s: Item) => run(async () => { await team.save(s); onDevice(device.filter((d) => d.id !== s.id)); }, `\u201c${s.name}\u201d is now shared with the team.`);
  const remove = (s: Item) => {
    setAsking('');
    if (s.shared) run(() => team.remove(s.id), `Deleted \u201c${s.name}\u201d.`); else onDevice(device.filter((d) => d.id !== s.id));
  };

  const columns = [{ id: 'base', name: 'Base', inputs: BASE_INPUTS }, { id: 'now', name: 'Current settings', inputs }, ...items.filter((s) => picked.includes(s.id))];
  const results = columns.map((c) => figures(c.inputs));
  const changed = DEFS.filter((d) => columns.some((c) => c.inputs[d.key] !== BASE_INPUTS[d.key]));
  return (
    <>
      <h1>Saved scenarios</h1>
      {!shared && (
        <section className="bx ask">
          <p>{team.status === 'off' ? 'Accounts are not available, so scenarios are saved on this device only.' : team.status === 'waiting' ? 'The team owner has not added you yet.' : 'Sign in to save scenarios for the whole team to discuss.'}</p>
          {team.status !== 'off' && team.status !== 'loading' && <button type="button" className="btn" onClick={onAccount}>{team.status === 'out' ? 'Sign in or sign up' : 'Open account'}</button>}
        </section>
      )}
      <section className="bx">
        <form className="save" onSubmit={save}>
          <label>Name for the current settings<input id="sv-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required /></label>
          <label>Note for discussion<textarea id="sv-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} /></label>
          <button type="submit" className="btn" disabled={busy}>{shared ? 'Save for the team' : 'Save on this device'}</button>
        </form>
        {says && <p role="status" className="says">{says}</p>}
      </section>
      {cards.length === 0 && <p className="nt">Nothing saved yet.</p>}
      {cards.map((s) => (
        <section className="bx sc1" key={s.id}>
          <header>
            <h2>{s.name}</h2>
            <span className="key">{s.shared ? `${s.by}, ` : 'This device only, '}{new Date(s.when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </header>
          {s.note && <p>{s.note}</p>}
          <div className="need">{s.figures.slice(0, 5).map(([l, v]) => <div key={l}><span>{l}</span><b>{v}</b></div>)}</div>
          <div className="row">
            <button type="button" className="btn" onClick={() => onLoad(s)}>Open</button>
            <label className="tick"><input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />Compare</label>
            {!s.shared && shared && <button type="button" className="more" disabled={busy} onClick={() => share(s)}>Share with the team</button>}
            {s.canDelete && (asking === s.id
              ? <><button type="button" className="more bad" disabled={busy} onClick={() => remove(s)}>Yes, delete it</button><button type="button" className="more" onClick={() => setAsking('')}>Keep it</button></>
              : <button type="button" className="more" onClick={() => setAsking(s.id)}>Delete</button>)}
          </div>
        </section>
      ))}
      {columns.length > 2 && (
        <section className="bx">
          <header><h2>Side by side</h2></header>
          <div className="wrap">
            <table className="tt pay side">
              <thead><tr><th>Result</th>{columns.map((c) => <th key={c.id}>{c.name}</th>)}</tr></thead>
              <tbody>{results[0].map(([label], i) => <tr key={label}><td>{label}</td>{results.map((r, j) => <td key={columns[j].id}>{r[i][1]}</td>)}</tr>)}</tbody>
              <thead><tr><th colSpan={columns.length + 1}>Settings that differ from base</th></tr></thead>
              <tbody>{changed.map((d) => <tr key={d.key}><td>{d.label}</td>{columns.map((c) => <td key={c.id} className={c.inputs[d.key] !== BASE_INPUTS[d.key] ? 'dif' : ''}>{d.show(c.inputs[d.key])}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
};
