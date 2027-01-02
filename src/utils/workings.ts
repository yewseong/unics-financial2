import type { Inputs } from '../engine.ts';
import { INPUT_CATEGORIES } from '../constants/presets.ts';
import { at, careRatio } from './pageFigures.ts';
import type { Result } from './pageFigures.ts';

// A spreadsheet that works out patients, nurses and doctors again with its own formulas, next to the app's figures
export type Key = keyof Inputs;
export type Values = Record<string, number>;
export interface Column { key: string; group: string; title: string; how: string; formula: (n: number) => string; value: (c: Values, before: Values, m: number) => number; whole?: boolean; app?: boolean }

const PATIENT_KEYS: Key[] = ['patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'patientBudgetY4', 'patientBudgetY5', 'patientCost', 'freePatients', 'freeGrowthPct', 'visitsPerPatient', 'visitsPerMonth'];
const NURSE_KEYS: Key[] = ['ftStart', 'ptStart', 'docStart', 'nurseBudgetEarly', 'nurseBudgetLater', 'nurseCost', 'ftSharePct', 'docJoining', 'ftLeavingPct', 'ptLeavingPct', 'docLeavingPct',
  'affiliates', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'nursesPerPartner', 'partnerDoctorPct'];
// Labels that need more words when read without their page
const LABELS: Partial<Record<Key, string>> = {
  ftStart: 'Full-time nurses at launch', ptStart: 'Part-time nurses at launch', docStart: 'Doctors at launch',
  ftLeavingPct: 'Full-time nurses leaving per month', ptLeavingPct: 'Part-time nurses leaving per month', docLeavingPct: 'Doctors leaving per month', docJoining: 'Doctors joining per month',
  nursesPerPartner: 'People each partner brings per month', nurseBudgetEarly: 'Nurse recruitment budget per month, years 1 and 2', nurseBudgetLater: 'Nurse recruitment budget per month, years 3 to 5',
};
const INPUTS = 'Inputs used', PATIENTS = 'Patients', NURSES = 'Nurses and doctors';
export const FIRST = 7, LAST = FIRST + 59; // rows holding months 1 to 60
const INPUT_ROW = Object.fromEntries([...PATIENT_KEYS.map((k, i) => [k, 6 + i]), ...NURSE_KEYS.map((k, i) => [k, 9 + PATIENT_KEYS.length + i])]) as Record<Key, number>;
const CARE_ROW = 6 + PATIENT_KEYS.length; // months under care, worked out from two inputs
const inp = (k: Key) => `'${INPUTS}'!$B$${INPUT_ROW[k]}`;
const CARE = `'${INPUTS}'!$B$${CARE_ROW}`;
const isPercent = (k: Key) => k.endsWith('Pct');
export const letter = (n: number): string => (n > 26 ? letter(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));
const up = (n: number) => Math.max(0, Math.ceil(n - 1e-9));
const upFormula = (cell: string) => `ROUNDUP(MAX(0,${cell}-0.000000001),0)`;

export const monthsUnderCare = (s: Inputs) => Math.ceil(Math.max(1, s.visitsPerPatient) / Math.max(1, s.visitsPerMonth));

function columns(s: Inputs, r: Result): { patients: Column[]; nurses: Column[] } {
  const care = monthsUnderCare(s), news: number[] = [];
  const P = (key: string) => letter(3 + patients.findIndex((c) => c.key === key));
  const N = (key: string) => letter(3 + nurses.findIndex((c) => c.key === key));
  const patients: Column[] = [
    { key: 'budget', group: 'From marketing and unpaid', title: 'Marketing budget, RM', how: 'The budget for that year', whole: true, formula: (n) => `INDEX('${INPUTS}'!$B$${INPUT_ROW.patientBudgetY1}:$B$${INPUT_ROW.patientBudgetY5},B${n})`,
      value: (_c, _b, m) => [s.patientBudgetY1, s.patientBudgetY2, s.patientBudgetY3, s.patientBudgetY4, s.patientBudgetY5][Math.ceil(m / 12) - 1] },
    { key: 'exact', group: 'From marketing and unpaid', title: 'Budget \u00F7 cost', how: 'Budget \u00F7 cost per conversion', formula: (n) => `${P('budget')}${n}/${inp('patientCost')}`, value: (c) => c.budget / s.patientCost },
    { key: 'won', group: 'From marketing and unpaid', title: 'From marketing', how: 'Rounded up to the next whole patient', whole: true, formula: (n) => upFormula(`${P('exact')}${n}`), value: (c) => up(c.exact) },
    { key: 'free', group: 'From marketing and unpaid', title: 'Unpaid new patients', how: 'Month 1 figure, growing each month', formula: (n) => `${inp('freePatients')}*(1+${inp('freeGrowthPct')})^(A${n}-1)`,
      value: (_c, _b, m) => s.freePatients * Math.pow(1 + s.freeGrowthPct / 100, m - 1) },
    { key: 'start', group: 'New and active patients', title: 'Active the month before', how: 'Last month\u2019s active patients', formula: (n) => (n === FIRST ? '0' : `${P('active')}${n - 1}`), value: (_c, b) => b.active ?? 0 },
    { key: 'done', group: 'New and active patients', title: 'Finished care', how: 'New patients from the month their care began', formula: (n) => `SUMIFS(${P('new')}$${FIRST}:${P('new')}$${LAST},A$${FIRST}:A$${LAST},A${n}-${CARE})`, value: (_c, _b, m) => news[m - 1 - care] ?? 0 },
    { key: 'new', group: 'New and active patients', title: 'NEW patients', how: 'From marketing + unpaid', formula: (n) => `${P('won')}${n}+${P('free')}${n}`, value: (c, _b, m) => (news[m - 1] = c.won + c.free) },
    { key: 'active', group: 'New and active patients', title: 'ACTIVE patients', how: 'Month before \u2212 finished + new', formula: (n) => `${P('start')}${n}-${P('done')}${n}+${P('new')}${n}`, value: (c) => c.start - c.done + c.new },
    { key: 'appNew', group: 'Check against the app', title: 'App: new', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => at(r, m).newPatients },
    { key: 'appActive', group: 'Check against the app', title: 'App: active', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => careRatio(s, r, m).patients },
    { key: 'gap', group: 'Check against the app', title: 'Difference', how: 'Should be 0', formula: (n) => `ROUND(ABS(${P('new')}${n}-${P('appNew')}${n})+ABS(${P('active')}${n}-${P('appActive')}${n}),4)`, value: (c) => +(Math.abs(c.new - c.appNew) + Math.abs(c.active - c.appActive)).toFixed(4) },
  ];
  // Everyone who works: at the start, those who leave, those who join, at the end
  const flow = (id: string, name: string, launch: string, launchValue: number, leaving: Key, joinedHow: string, joined: (n: number) => string, joinedValue: (c: Values) => number): Column[] => [
    { key: `${id}Start`, group: name, title: 'Month before', how: 'Month 1 uses the launch number', formula: (n) => (n === FIRST ? launch : `${N(`${id}End`)}${n - 1}`), value: (_c, b) => b[`${id}End`] ?? launchValue },
    { key: `${id}Left`, group: name, title: 'Left', how: 'Month before \u00D7 leaving %', formula: (n) => `IF(A${n}=1,0,${N(`${id}Start`)}${n}*${inp(leaving)})`, value: (c, _b, m) => (m === 1 ? 0 : c[`${id}Start`] * (s[leaving] as number) / 100) },
    { key: `${id}Joined`, group: name, title: 'Joined', how: joinedHow, formula: (n) => `IF(A${n}=1,0,${joined(n)})`, value: (c, _b, m) => (m === 1 ? 0 : joinedValue(c)) },
    { key: `${id}End`, group: name, title: 'ACTIVE', how: 'Month before \u2212 left + joined', formula: (n) => `${N(`${id}Start`)}${n}-${N(`${id}Left`)}${n}+${N(`${id}Joined`)}${n}`, value: (c) => c[`${id}Start`] - c[`${id}Left`] + c[`${id}Joined`] },
  ];
  const on = s.affiliates, ft = s.ftSharePct / 100, docs = s.partnerDoctorPct / 100;
  const nurses: Column[] = [
    ...flow('partner', 'Recruitment partners', `IF(${inp('affiliates')}="On",${inp('partnersStart')},0)`, on ? s.partnersStart : 0, 'partnersLeavingPct', 'Partners joining per month', () => `IF(${inp('affiliates')}="On",${inp('partnersJoining')},0)`, () => (on ? s.partnersJoining : 0)),
    { key: 'budget', group: 'New nurses', title: 'Recruitment budget, RM', how: 'Starts in month 2', whole: true, formula: (n) => `IF(A${n}=1,0,IF(B${n}<=2,${inp('nurseBudgetEarly')},${inp('nurseBudgetLater')}))`, value: (_c, _b, m) => (m === 1 ? 0 : m <= 24 ? s.nurseBudgetEarly : s.nurseBudgetLater) },
    { key: 'ads', group: 'New nurses', title: 'From adverts', how: 'Budget \u00F7 cost per conversion, rounded up', whole: true, formula: (n) => upFormula(`${N('budget')}${n}/${inp('nurseCost')}`), value: (c) => up(c.budget / s.nurseCost) },
    { key: 'brought', group: 'New nurses', title: 'People from partners', how: 'Partners the month before \u00D7 people each brings', formula: (n) => `IF(A${n}=1,0,${N('partnerStart')}${n}*${inp('nursesPerPartner')})`, value: (c, _b, m) => (m === 1 ? 0 : c.partnerStart * s.nursesPerPartner) },
    { key: 'broughtDocs', group: 'New nurses', title: 'Of whom doctors', how: 'People from partners \u00D7 doctors %', formula: (n) => `${N('brought')}${n}*${inp('partnerDoctorPct')}`, value: (c) => c.brought * docs },
    { key: 'new', group: 'New nurses', title: 'NEW nurses', how: 'Adverts + partners, without the doctors', formula: (n) => `${N('ads')}${n}+${N('brought')}${n}-${N('broughtDocs')}${n}`, value: (c) => c.ads + c.brought - c.broughtDocs },
    ...flow('ft', 'Full-time nurses', inp('ftStart'), s.ftStart, 'ftLeavingPct', 'New nurses \u00D7 full-time %', (n) => `${N('new')}${n}*${inp('ftSharePct')}`, (c) => c.new * ft),
    ...flow('pt', 'Part-time nurses', inp('ptStart'), s.ptStart, 'ptLeavingPct', 'New nurses \u00D7 the rest', (n) => `${N('new')}${n}*(1-${inp('ftSharePct')})`, (c) => c.new * (1 - ft)),
    ...flow('doc', 'Doctors', inp('docStart'), s.docStart, 'docLeavingPct', 'Joining per month + from partners', (n) => `${inp('docJoining')}+${N('broughtDocs')}${n}`, (c) => s.docJoining + c.broughtDocs),
    { key: 'joined', group: 'All nurses and doctors', title: 'NEW', how: 'Joined, all three groups', formula: (n) => `${N('ftJoined')}${n}+${N('ptJoined')}${n}+${N('docJoined')}${n}`, value: (c) => c.ftJoined + c.ptJoined + c.docJoined },
    { key: 'active', group: 'All nurses and doctors', title: 'ACTIVE', how: 'Active, all three groups', formula: (n) => `${N('ftEnd')}${n}+${N('ptEnd')}${n}+${N('docEnd')}${n}`, value: (c) => c.ftEnd + c.ptEnd + c.docEnd },
    { key: 'each', group: 'All nurses and doctors', title: 'Patients for each', how: 'Active patients \u00F7 active nurses and doctors', formula: (n) => `IF(${N('active')}${n}=0,0,'${PATIENTS}'!${P('active')}${n}/${N('active')}${n})`, value: (c, _b, m) => (c.active > 0 ? careRatio(s, r, m).patients / c.active : 0) },
    { key: 'appNew', group: 'Check against the app', title: 'App: new nurses', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => at(r, m).newNurses },
    { key: 'appActive', group: 'Check against the app', title: 'App: active, all', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => careRatio(s, r, m).people },
    { key: 'gap', group: 'Check against the app', title: 'Difference', how: 'Should be 0', formula: (n) => `ROUND(ABS(${N('new')}${n}-${N('appNew')}${n})+ABS(${N('active')}${n}-${N('appActive')}${n}),4)`, value: (c) => +(Math.abs(c.new - c.appNew) + Math.abs(c.active - c.appActive)).toFixed(4) },
  ];
  return { patients, nurses };
}

export const run = (list: Column[]) => {
  const rows: Values[] = [];
  for (let m = 1; m <= 60; m++) {
    const c: Values = {};
    for (const col of list) c[col.key] = col.value(c, rows[m - 2] ?? {}, m);
    rows.push(c);
  }
  return rows;
};

// The months as worked out here, without using the app's own monthly figures
export function workings(s: Inputs, r: Result) {
  const cols = columns(s, r);
  return { ...cols, patientRows: run(cols.patients), nurseRows: run(cols.nurses) };
}

export type Workbook = import('exceljs').Workbook;
export type Sheet = import('exceljs').Worksheet;
export const FONT = { name: 'Calibri', size: 11 };
export const fill = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });
const WHOLE = '#,##0;-#,##0;0', PART = '#,##0.00;-#,##0.00;0', TENTH = '#,##0.0;-#,##0.0;0';
export const NAVY = 'FF112D4E', BLUE = 'FF3F72AF', PALE = 'FFDBE2EF', YELLOW = 'FFFFF6CC';

export const heading = (ws: Sheet, title: string, note: string) => {
  ws.getCell('A1').value = title;
  ws.getCell('A1').font = { ...FONT, bold: true, size: 14 };
  ws.getCell('A2').value = note;
  ws.getCell('A2').font = { ...FONT, italic: true, color: { argb: 'FF4A5F7C' } };
};
export const band = (ws: Sheet, row: number, texts: string[]) => texts.forEach((t, i) => {
  const c = ws.getCell(row, i + 1);
  c.value = t;
  c.font = { ...FONT, bold: true, color: { argb: 'FFFFFFFF' } };
  c.fill = fill(NAVY);
  c.alignment = { vertical: 'middle', wrapText: true };
});

export function monthSheet(wb: Workbook, name: string, title: string, note: string, list: Column[], rows: Values[]) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', xSplit: 2, ySplit: FIRST - 1 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '4:6' } });
  heading(ws, title, note);
  band(ws, 5, ['Month', 'Year', ...list.map((c) => c.title)]);
  ws.getRow(5).height = 32;
  ws.getRow(6).height = 62;
  ws.getColumn(1).width = 8;
  ws.getColumn(2).width = 7;
  list.forEach((c, i) => {
    const n = i + 3, first = i === 0 || list[i - 1].group !== c.group;
    ws.getColumn(n).width = 15;
    const top = ws.getCell(4, n);
    top.fill = fill(PALE);
    if (first) { top.value = c.group; top.font = { ...FONT, bold: true, color: { argb: BLUE } }; }
    const how = ws.getCell(6, n);
    how.value = c.how;
    how.font = { ...FONT, size: 10, italic: true, color: { argb: 'FF4A5F7C' } };
    how.alignment = { wrapText: true, vertical: 'top' };
    ws.getCell(5, n).alignment = { wrapText: true, vertical: 'middle', horizontal: 'right' };
    const key = /^(NEW|ACTIVE|TOTAL)/.test(c.title);
    rows.forEach((row, m) => {
      const cell = ws.getCell(FIRST + m, n);
      cell.value = c.app ? row[c.key] : { formula: c.formula(FIRST + m), result: row[c.key] };
      cell.numFmt = c.whole ? WHOLE : name === PATIENTS && c.key !== 'exact' ? TENTH : PART;
      cell.font = { ...FONT, bold: key, ...(c.app ? { color: { argb: 'FF6B7A90' } } : {}) };
      if (key) cell.fill = fill('FFF0F4FA');
      if (first) cell.border = { left: { style: 'thin', color: { argb: 'FFB8C4D6' } } };
    });
  });
  rows.forEach((_, m) => {
    ws.getCell(FIRST + m, 1).value = m + 1;
    ws.getCell(FIRST + m, 2).value = { formula: `ROUNDUP(A${FIRST + m}/12,0)`, result: Math.ceil((m + 1) / 12) };
    for (const n of [1, 2]) ws.getCell(FIRST + m, n).font = { ...FONT, bold: n === 1 };
  });
}

// A worked example: each step is a label, the sum in words with live figures in it, and the result
export interface Figure { f: string; v: number; places: number }
export type Part = string | Figure;
export type Step = string | [string, Part[], Figure];
export const EXAMPLE_MONTH = 12;
export const quote = (t: string) => `"${t.replace(/"/g, '""')}"`;
const show = (n: number, places: number) => n.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places });
export function monthPicker(ws: Sheet) {
  ws.getCell('A4').value = 'Month to work through';
  ws.getCell('A4').font = { ...FONT, bold: true };
  const pick = ws.getCell('B4');
  pick.value = EXAMPLE_MONTH;
  pick.fill = fill(YELLOW);
  pick.font = { ...FONT, bold: true, color: { argb: 'FF0000FF' } };
  pick.alignment = { horizontal: 'left' };
  pick.dataValidation = { type: 'whole', operator: 'between', formulae: [1, 60], showErrorMessage: true, errorTitle: 'Month', error: 'Type a whole number from 1 to 60.' };
}
export function stepTable(ws: Sheet, top: number, steps: Step[]) {
  band(ws, top, ['Step', 'The sum', 'Result']);
  ws.getCell(top, 3).alignment = { horizontal: 'right' };
  let row = top + 1;
  for (const step of steps) {
    if (typeof step === 'string') {
      ws.getCell(row, 1).value = step;
      ws.getCell(row, 1).font = { ...FONT, bold: true, color: { argb: BLUE } };
    } else {
      const [label, parts, end] = step;
      ws.getCell(row, 1).value = label;
      ws.getCell(row, 2).value = {
        formula: parts.map((p) => (typeof p === 'string' ? quote(p) : `TEXT(${p.f},"#,##0${p.places ? `.${'0'.repeat(p.places)}` : ''}")`)).join('&'),
        result: parts.map((p) => (typeof p === 'string' ? p : show(p.v, p.places))).join(''),
      };
      ws.getCell(row, 3).value = { formula: end.f, result: end.v };
      ws.getCell(row, 3).numFmt = `#,##0${end.places ? `.${'0'.repeat(end.places)}` : ''}`;
      for (const n of [1, 2, 3]) ws.getCell(row, n).font = { ...FONT, bold: n === 3 || /^(All|Active|Total)/.test(label) };
    }
    row++;
  }
  return row;
}

export const INPUT_SHEET = INPUTS;
export function inputSheet(wb: Workbook, scenarioName: string) {
  const wi = wb.addWorksheet(INPUTS, { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1 } });
  heading(wi, `Inputs used: ${scenarioName}`, 'Change a yellow cell to see what happens in the other sheets. This does not change the app.');
  [52, 14, 62].forEach((w, i) => { wi.getColumn(i + 1).width = w; });
  band(wi, 4, ['Input', 'Value', 'Where it comes from']);
  wi.getCell('B4').alignment = { horizontal: 'right' };
  wi.getCell('C4').alignment = { horizontal: 'left', indent: 1 };
  return wi;
}
export function inputHeading(wi: Sheet, n: number, title: string) {
  wi.getCell(n, 1).value = title;
  wi.getCell(n, 1).font = { ...FONT, bold: true, color: { argb: BLUE } };
}
// One input on the sheet. Percentages are stored as real percentages, and choices as two words
export function inputRow(wi: Sheet, n: number, s: Inputs, k: Key, label?: string, words: [string, string] = ['On', 'Off']) {
  const f = INPUT_CATEGORIES.flatMap((c) => c.fields).find((x) => x.key === k), value = s[k], cell = wi.getCell(n, 2);
  wi.getCell(n, 1).value = `${label ?? f?.label ?? 'Partner programme'}${f?.unit === 'RM' ? ', RM' : ''}`;
  wi.getCell(n, 1).font = FONT;
  cell.value = typeof value === 'boolean' ? (value ? words[0] : words[1]) : isPercent(k) ? value / 100 : value;
  cell.numFmt = isPercent(k) ? '0.0%' : Number.isInteger(value) ? '#,##0' : '#,##0.00';
  cell.fill = fill(YELLOW);
  cell.alignment = { horizontal: 'right' };
  cell.font = { ...FONT, color: { argb: 'FF0000FF' } };
  if (typeof value === 'boolean') cell.dataValidation = { type: 'list', formulae: [`"${words.join(',')}"`] };
  wi.getCell(n, 3).value = f?.helpText ?? 'Your decision';
  wi.getCell(n, 3).alignment = { horizontal: 'left', indent: 1 };
  wi.getCell(n, 3).font = { ...FONT, color: { argb: 'FF4A5F7C' } };
}

export async function saveWorkbook(fileName: string, fillIn: (wb: Workbook) => void) {
  const mod = await import('exceljs');
  const ExcelJS = (mod.default || mod) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  fillIn(wb);
  const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName.replace(/[^a-zA-Z0-9]+/g, '_')}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function addWorkingsSheets(wb: Workbook, s: Inputs, r: Result, scenarioName: string) {
  const { patients, nurses, patientRows, nurseRows } = workings(s, r), care = monthsUnderCare(s);
  const P = (key: string) => letter(3 + patients.findIndex((c) => c.key === key)), N = (key: string) => letter(3 + nurses.findIndex((c) => c.key === key));

  // Sheet 1: one month worked through, and a yearly summary
  const ws = wb.addWorksheet('How it works', { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  heading(ws, `How patients, nurses and doctors are counted: ${scenarioName}`, 'Type any month from 1 to 60 in the yellow cell to see it worked out.');
  [38, 74, 14, 14, 14, 14].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const M = EXAMPLE_MONTH;
  monthPicker(ws);
  const pat = (key: string, places = 0): Figure => ({ f: `INDEX('${PATIENTS}'!$${P(key)}$${FIRST}:$${P(key)}$${LAST},$B$4)`, v: patientRows[M - 1][key], places });
  const nur = (key: string, places = 2): Figure => ({ f: `INDEX('${NURSES}'!$${N(key)}$${FIRST}:$${N(key)}$${LAST},$B$4)`, v: nurseRows[M - 1][key], places });
  const set = (k: Key, places = 0): Part => ({ f: inp(k), v: s[k] as number, places });
  const pc = (k: Key): Part => ({ f: `100*${inp(k)}`, v: s[k] as number, places: 1 });
  const other = (k: Key): Part => ({ f: `100-100*${inp(k)}`, v: 100 - (s[k] as number), places: 1 });
  const flowText = (id: string): Part[] => [nur(`${id}Start`), ' the month before \u2212 ', nur(`${id}Left`), ' left + ', nur(`${id}Joined`), ' joined'];
  const steps: Step[] = [
    'Patients',
    ['New patients from marketing', ['RM', pat('budget'), ' budget \u00F7 RM', set('patientCost'), ' per conversion = ', pat('exact', 2), ', rounded up'], pat('won')],
    ['All new patients', [pat('won', 1), ' from marketing + ', pat('free', 1), ' unpaid'], pat('new', 1)],
    ['Months each patient is under care', [set('visitsPerPatient'), ' visits \u00F7 ', set('visitsPerMonth'), ' a month, rounded up'], { f: CARE, v: care, places: 0 }],
    ['Active patients', [pat('start', 1), ' the month before \u2212 ', pat('done', 1), ' finished + ', pat('new', 1), ' new'], pat('active', 1)],
    'Nurses and doctors',
    ['New nurses from adverts', ['RM', nur('budget', 0), ' budget \u00F7 RM', set('nurseCost'), ' per conversion, rounded up'], nur('ads', 0)],
    ['New nurses from partners', [nur('partnerStart'), ' partners \u00D7 ', set('nursesPerPartner', 2), ' people each, without the ', pc('partnerDoctorPct'), '% who are doctors. None in month 1'], { f: `(${nur('brought').f}-${nur('broughtDocs').f})`, v: nurseRows[M - 1].brought - nurseRows[M - 1].broughtDocs, places: 2 }],
    ['Full-time nurses who joined', [nur('new'), ' new nurses \u00D7 ', pc('ftSharePct'), '% full-time'], nur('ftJoined')],
    ['Active full-time nurses', flowText('ft'), nur('ftEnd')],
    ['Part-time nurses who joined', [nur('new'), ' new nurses \u00D7 ', other('ftSharePct'), '% part-time'], nur('ptJoined')],
    ['Active part-time nurses', flowText('pt'), nur('ptEnd')],
    ['Doctors who joined', [nur('docJoined'), ' = joining per month (', set('docJoining', 2), ') + from partners (', nur('broughtDocs'), '). None in month 1'], nur('docJoined')],
    ['Active doctors', flowText('doc'), nur('docEnd')],
    ['All active nurses and doctors', [nur('ftEnd'), ' full-time + ', nur('ptEnd'), ' part-time + ', nur('docEnd'), ' doctors'], nur('active')],
    ['Patients for each nurse or doctor', [pat('active', 1), ' active patients \u00F7 ', nur('active'), ' active nurses and doctors'], nur('each')],
  ];
  let row = stepTable(ws, 6, steps);
  row++;
  band(ws, row, ['Every year', '', 'New patients', 'Active patients', 'New nurses and doctors', 'Active nurses and doctors']);
  ws.getRow(row).height = 46;
  for (const n of [3, 4, 5, 6]) ws.getCell(row, n).alignment = { wrapText: true, horizontal: 'right', vertical: 'middle' };
  for (const m of [1, 12, 24, 36, 48, 60]) {
    row++;
    ws.getCell(row, 1).value = `Month ${m}`;
    ws.getCell(row, 1).font = FONT;
    const n = FIRST + m - 1;
    ([[PATIENTS, P('new'), patientRows[m - 1].new], [PATIENTS, P('active'), patientRows[m - 1].active], [NURSES, N('joined'), nurseRows[m - 1].joined], [NURSES, N('active'), nurseRows[m - 1].active]] as [string, string, number][])
      .forEach(([sheet, col, v], i) => {
        const c = ws.getCell(row, i + 3);
        c.value = { formula: `'${sheet}'!${col}${n}`, result: v };
        c.numFmt = '#,##0.0';
        c.font = FONT;
      });
  }
  row += 2;
  const gap = (sheet: string, col: string) => `MAX('${sheet}'!${col}${FIRST}:${col}${LAST})`;
  const biggest = Math.max(...patientRows.map((x) => x.gap), ...nurseRows.map((x) => x.gap));
  const same = 'Matches the app in all 60 months', differs = 'Does not match the app. This is expected if you changed a yellow cell on "Inputs used"';
  ws.getCell(row, 1).value = 'Check against the app';
  ws.getCell(row, 2).value = { formula: `IF(MAX(${gap(PATIENTS, P('gap'))},${gap(NURSES, N('gap'))})<0.001,${quote(same)},${quote(differs)})`, result: biggest < 0.001 ? same : differs };
  for (const n of [1, 2]) ws.getCell(row, n).font = { ...FONT, bold: true };
  row += 2;
  ws.getCell(row, 1).value = 'Good to know';
  ws.getCell(row, 1).font = { ...FONT, bold: true, color: { argb: BLUE } };
  for (const t of [
    'A patient counts as active for every month they have a visit, even if only a few visits are left in the last month.',
    'New patients count as active even if no nurse is free to visit them. The Nurses page in the app shows visits lost.',
    'The marketing budget changes once a year, so new patients move in steps at months 13, 25, 37 and 49.',
    'Nurses and doctors at launch are not counted as new. Recruitment starts in month 2.',
    'Part numbers, such as 0.5 of a doctor, are averages: one person every two months.',
  ]) { ws.getCell(++row, 1).value = `\u2022 ${t}`; ws.getCell(row, 1).font = FONT; }

  // Sheet 2: the inputs these sheets use
  const wi = inputSheet(wb, scenarioName);
  const write = (title: string, keys: Key[]) => {
    inputHeading(wi, INPUT_ROW[keys[0]] - 1, title);
    for (const k of keys) inputRow(wi, INPUT_ROW[k], s, k, LABELS[k]);
  };
  write('Patients', PATIENT_KEYS);
  wi.getCell(CARE_ROW, 1).value = 'Months each patient is under care';
  wi.getCell(CARE_ROW, 2).value = { formula: `ROUNDUP(MAX(1,B${INPUT_ROW.visitsPerPatient})/MAX(1,B${INPUT_ROW.visitsPerMonth}),0)`, result: care };
  wi.getCell(CARE_ROW, 3).value = 'Worked out: visits per patient \u00F7 visits per month, rounded up';
  for (const n of [1, 2, 3]) wi.getCell(CARE_ROW, n).font = { ...FONT, bold: n < 3 };
  wi.getCell(CARE_ROW, 3).alignment = { horizontal: 'left', indent: 1 };
  write('Nurses, doctors and partners', NURSE_KEYS);

  // Sheets 3 and 4: every month
  monthSheet(wb, PATIENTS, `New and active patients each month: ${scenarioName}`, 'Every figure is a live formula. Click a cell to see it.', patients, patientRows);
  monthSheet(wb, NURSES, `New and active nurses and doctors each month: ${scenarioName}`, 'Every figure is a live formula. Click a cell to see it.', nurses, nurseRows);
}

export const downloadWorkings = (s: Inputs, r: Result, scenarioName: string) =>
  saveWorkbook(`UNICSMED Patients and nurses ${scenarioName}`, (wb) => addWorkingsSheets(wb, s, r, scenarioName));
