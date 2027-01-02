import React, { useEffect, useRef, useState } from 'react';
import type { Inputs } from '../../engine.ts';
import type { AssumptionsMetadataMap, AssumptionSource } from '../../types.ts';
import type { PageId } from '../../constants/pageInputs.ts';
import { PAGE_INPUTS } from '../../constants/pageInputs.ts';
import { BASE_INPUTS, INPUT_CATEGORIES, NO_UPPER_LIMIT } from '../../constants/presets.ts';
import { rm } from '../../pages/parts.tsx';

type Key = keyof Inputs;
const FIELDS = Object.fromEntries(INPUT_CATEGORIES.flatMap((c) => c.fields).map((f) => [f.key, f]));
const CHOICES = Object.fromEntries(INPUT_CATEGORIES.flatMap((c) => c.choices ?? []).map((c) => [c.key, c]));

// On Profit drivers, one slider moves a whole group, as a percentage of base
const GROUPS: Partial<Record<Key, { label: string; keys: Key[] }>> = {
  patientBudgetY1: { label: 'Patient marketing budget', keys: ['patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'patientBudgetY4', 'patientBudgetY5'] },
  teamY1: { label: 'Core team pay', keys: ['teamY1', 'teamY2', 'teamY3', 'teamY4', 'teamY5'] },
};

// Short labels that make sense outside their old section
const LABELS: Partial<Record<Key, string>> = {
  patientCost: 'Cost per new patient', nurseCost: 'Cost per new nurse', doctorCost: 'Cost per new doctor', bookingFee: 'Booking fee',
  teamY1: 'Team pay a month, year 1', teamY2: 'Team pay a month, year 2', teamY3: 'Team pay a month, year 3', teamY4: 'Team pay a month, year 4', teamY5: 'Team pay a month, year 5',
  patientBudgetY1: 'Marketing a month, year 1', patientBudgetY2: 'Marketing a month, year 2', patientBudgetY3: 'Marketing a month, year 3', patientBudgetY4: 'Marketing a month, year 4', patientBudgetY5: 'Marketing a month, year 5',
  nurseBudgetEarly: 'Nurse recruitment a month, years 1 and 2', nurseBudgetLater: 'Nurse recruitment a month, years 3 to 5',
  visitsPerHire: 'Visits a month per extra staff member', hirePay: 'Extra staff pay a month', firstHireMonth: 'First extra hire, month', officeRent: 'Office rent a month', officeSetup: 'Office deposit and setup',
  boughtViaUnicsmedPct: 'Dressings bought through UNICSMED', ftIncome: 'Income a full-time nurse needs a month',
  ftStart: 'Full-time nurses at launch', ftLeavingPct: 'Full-time nurses leaving a month', ptStart: 'Part-time nurses at launch', ptLeavingPct: 'Part-time nurses leaving a month',
  subscription: 'Subscription a month per nurse or doctor', adminChargePct: 'Admin charge, share of booking fee', doctorChargePct: 'Doctor admin charge, share of booking fee',
  docStart: 'Doctors at launch', docJoining: 'Doctors joining a month', docLeavingPct: 'Doctors leaving a month',
};

interface Props {
  page: PageId;
  title: string;
  inputs: Inputs;
  onEdit: (next: Inputs, editId: number) => void; // one editId = one Undo step
  metadata: AssumptionsMetadataMap;
  onMetadata: (next: AssumptionsMetadataMap) => void;
}

interface FieldProps {
  id: string; label: string; unit: string; min: number; max: number; step: number; value: number; base: number;
  noLimit?: boolean; // any larger number can be typed, and the slider stretches to fit
  onChange: (v: number) => void; onStart: () => void; children?: React.ReactNode; info?: () => void;
}
const Field: React.FC<FieldProps> = ({ id, label, unit, min, max, step, value, base, noLimit, onChange, onStart, children, info }) => {
  const [draft, setDraft] = useState<string | null>(null); // text while typing; used when the box is left or Enter is pressed
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) {
      const v = Math.min(noLimit ? Number.MAX_SAFE_INTEGER : max, Math.max(min, Number(draft)));
      if (v !== value) { onStart(); onChange(v); }
    }
    setDraft(null);
  };
  const baseText = unit === 'RM' ? rm(base) : unit === 'USD' ? `US$${base}` : `${base}${unit === '%' ? '%' : unit === 'MB' ? ' MB' : ''}`;
  return (
    <div className={Math.abs(value - base) > 1e-6 ? 'v ch' : 'v'}>
      <div className="vr">
        <label htmlFor={id}>{label}</label>
        <span className="vn">
          {unit === 'RM' ? 'RM' : unit === 'USD' ? 'US$' : ''}
          <input id={id} type="number" inputMode="decimal" min={min} max={noLimit ? undefined : max} step={step} value={draft ?? value}
            onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
          {unit === '%' ? '%' : ''}
        </span>
      </div>
      <input type="range" aria-label={`${label}, slider`} min={min} max={noLimit ? Math.max(max, value) : max} step={step} value={value}
        onPointerDown={onStart} onKeyDown={onStart} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="vb"><span>Base: {baseText}</span>{info && <button type="button" onClick={info} aria-label={`Source and note for ${label}`}>i</button>}</div>
      {children}
    </div>
  );
};

export const VariablePanel: React.FC<Props> = ({ page, title, inputs, onEdit, metadata, onMetadata }) => {
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState(false); // small screens only
  const [infoKey, setInfoKey] = useState<Key | null>(null);
  const editId = useRef(0);
  const start = () => { editId.current += 1; };
  useEffect(() => { setMore(false); setInfoKey(null); setOpen(false); }, [page]);

  const set = (key: Key, v: number | boolean) => {
    const next = { ...inputs, [key]: v } as Inputs;
    // Basic and Advanced shares cannot pass 100% together; the rest is Specialist
    if (key === 'basicSharePct') next.advancedSharePct = Math.min(next.advancedSharePct, 100 - Number(v));
    if (key === 'advancedSharePct') next.basicSharePct = Math.min(next.basicSharePct, 100 - Number(v));
    onEdit(next, editId.current);
  };

  const control = (key: Key) => {
    const group = page === 'drivers' ? GROUPS[key] : undefined;
    if (group) {
      const sum = (s: Inputs) => group.keys.reduce((a, k) => a + Number(s[k]), 0);
      return (
        <Field key={key} id={`g-${key}`} label={group.label} unit="%" min={30} max={200} step={5} base={100} noLimit={key === 'patientBudgetY1'}
          value={Math.round((sum(inputs) / sum(BASE_INPUTS)) * 1000) / 10} onStart={start}
          onChange={(v) => onEdit({ ...inputs, ...Object.fromEntries(group.keys.map((k) => [k, Math.round(Number(BASE_INPUTS[k]) * v) / 100])) } as Inputs, editId.current)} />
      );
    }
    const choice = CHOICES[key];
    if (choice) {
      return (
        <div key={key} className={inputs[key] === BASE_INPUTS[key] ? 'v' : 'v ch'}>
          <label htmlFor={`i-${key}`}>{choice.label}</label>
          <select id={`i-${key}`} value={choice.options.findIndex((o) => o.value === inputs[key])}
            onChange={(e) => { start(); set(key, choice.options[Number(e.target.value)].value); }}>
            {choice.options.map((o, i) => <option key={o.label} value={i}>{o.label}</option>)}
          </select>
        </div>
      );
    }
    const f = FIELDS[key];
    if (!f) return null;
    const meta = metadata[key] ?? { source: 'Estimate' as AssumptionSource, note: '' };
    return (
      <Field key={key} id={`i-${key}`} label={LABELS[key] ?? f.label} unit={f.unit} min={f.min} max={f.max} step={f.step} noLimit={NO_UPPER_LIMIT.includes(key)}
        value={Number(inputs[key])} base={Number(BASE_INPUTS[key])} onStart={start} onChange={(v) => set(key, v)}
        info={() => setInfoKey(infoKey === key ? null : key)}>
        {infoKey === key && (
          <div className="vi">
            <label htmlFor={`s-${key}`}>Source</label>
            <select id={`s-${key}`} value={meta.source} onChange={(e) => onMetadata({ ...metadata, [key]: { ...meta, source: e.target.value as AssumptionSource } })}>
              {['Estimate', 'Quote received', 'Pilot result'].map((x) => <option key={x}>{x}</option>)}
            </select>
            <label htmlFor={`t-${key}`}>Note</label>
            <input id={`t-${key}`} value={meta.note} onChange={(e) => onMetadata({ ...metadata, [key]: { ...meta, note: e.target.value } })} />
          </div>
        )}
      </Field>
    );
  };

  const { visible, more: rest } = PAGE_INPUTS[page];
  return (
    <aside className={open ? 'pd' : 'pd shut'} aria-label={title}>
      <h2>{title}</h2>
      <button type="button" className="open" aria-expanded={open} onClick={() => setOpen(!open)}>{title}<span>{open ? 'Close' : 'Change'}</span></button>
      <div>
        {visible.map(control)}
        {rest.length > 0 && <button type="button" className="more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Fewer settings' : `More settings (${rest.length})`}</button>}
        {more && rest.map(control)}
      </div>
    </aside>
  );
};
