import type { Inputs, Month } from '../engine.ts';
import type { Result } from './pageFigures.ts';

// The scenario's profit and loss, month by month. Every line comes from simulate(); nothing is assumed here
export type LineId =
  | 'charge' | 'subscriptions' | 'dressings' | 'forfeits' | 'revenue'
  | 'payment' | 'refunds' | 'messages' | 'commission' | 'direct' | 'gross'
  | 'marketing' | 'recruitment' | 'team' | 'office' | 'hosting' | 'other' | 'running' | 'operating'
  | 'oneOff' | 'result';
export interface Line { id: LineId; label: string; kind: 'line' | 'sum'; heading?: string; adds?: LineId[]; less?: LineId[] }

// A 'sum' line is the lines it adds, minus the lines it takes away
export const LINES: Line[] = [
  { id: 'charge', label: 'Admin charge on booking fees', kind: 'line', heading: 'Revenue' },
  { id: 'subscriptions', label: 'Nurse and doctor subscriptions', kind: 'line' },
  { id: 'dressings', label: 'Margin on dressings', kind: 'line' },
  { id: 'forfeits', label: 'Forfeited booking fees', kind: 'line' },
  { id: 'revenue', label: 'Total revenue', kind: 'sum', adds: ['charge', 'subscriptions', 'dressings', 'forfeits'] },
  { id: 'payment', label: 'Payment fees', kind: 'line', heading: 'Direct costs' },
  { id: 'refunds', label: 'Refunds', kind: 'line' },
  { id: 'messages', label: 'Messages and visit insurance', kind: 'line' },
  { id: 'commission', label: 'Partner commission', kind: 'line' },
  { id: 'direct', label: 'Total direct costs', kind: 'sum', adds: ['payment', 'refunds', 'messages', 'commission'] },
  { id: 'gross', label: 'Gross profit', kind: 'sum', adds: ['revenue'], less: ['direct'] },
  { id: 'marketing', label: 'Patient marketing', kind: 'line', heading: 'Running costs' },
  { id: 'recruitment', label: 'Nurse and doctor recruitment', kind: 'line' },
  { id: 'team', label: 'Team and extra staff', kind: 'line' },
  { id: 'office', label: 'Office rent', kind: 'line' },
  { id: 'hosting', label: 'Hosting and software', kind: 'line' },
  { id: 'other', label: 'Insurance, accounting and security', kind: 'line' },
  { id: 'running', label: 'Total running costs', kind: 'sum', adds: ['marketing', 'recruitment', 'team', 'office', 'hosting', 'other'] },
  { id: 'operating', label: 'Operating profit', kind: 'sum', adds: ['gross'], less: ['running'] },
  { id: 'oneOff', label: 'One-off build, legal and setup', kind: 'line' },
  { id: 'result', label: 'Net income before tax', kind: 'sum', adds: ['operating'], less: ['oneOff'] },
];

export type Amounts = Record<LineId, number>;

export function monthAmounts(s: Inputs, r: Result, m: Month): Amounts {
  const { nurse, doctor } = r.kinds, nurses = m.ftVisits + m.ptVisits;
  const each = (key: 'commission' | 'productMargin' | 'forfeitGross' | 'gateway' | 'refunds') => nurses * nurse[key] + m.docVisits * doctor[key];
  const a = {
    charge: each('commission'), subscriptions: m.subscriptions, dressings: each('productMargin'), forfeits: each('forfeitGross'),
    payment: each('gateway') + (s.subscription > 0 ? m.subscribers * (s.subscription * s.gatewayPct / 100 + s.gatewayFlat) : 0),
    refunds: each('refunds'), messages: m.visits * (s.messaging + s.insurance), commission: m.affiliate,
    marketing: m.patientMarketing, recruitment: m.nurseMarketing, team: m.team, office: m.office, hosting: m.hosting, other: m.other, oneOff: m.oneOff,
  } as Amounts;
  for (const l of LINES) if (l.kind === 'sum') a[l.id] = (l.adds ?? []).reduce((t, k) => t + a[k], 0) - (l.less ?? []).reduce((t, k) => t + a[k], 0);
  return a;
}

export const addUp = (list: Amounts[]) =>
  Object.fromEntries(LINES.map((l) => [l.id, list.reduce((t, a) => t + a[l.id], 0)])) as Amounts;

// Before launch, years 1 to 5, and the total
export function yearAmounts(s: Inputs, r: Result) {
  const all = r.months.map((m) => ({ m: m.m, a: monthAmounts(s, r, m) }));
  const part = (from: number, to: number) => addUp(all.filter((x) => x.m >= from && x.m <= to).map((x) => x.a));
  return [
    { name: 'Before launch', amounts: part(-99, 0) },
    ...[1, 2, 3, 4, 5].map((y) => ({ name: `Year ${y}`, amounts: part(12 * y - 11, 12 * y) })),
    { name: 'Total', amounts: part(-99, 60) },
  ];
}

type Workbook = import('exceljs').Workbook;
const FONT = { name: 'Calibri', size: 11 };
const MONEY = '#,##0;[Red]-#,##0;"-"';
const letter = (n: number): string => (n > 26 ? letter(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));

// Two sheets with live formulas: the years add up the months, and the totals add up the lines
export function addProfitAndLossSheets(wb: Workbook, s: Inputs, r: Result, scenarioName: string) {
  const months = r.months.map((m) => ({ m: m.m, a: monthAmounts(s, r, m) })), years = yearAmounts(s, r);
  const FIRST = 5; // first row of figures, the same on both sheets
  const rowOf: Partial<Record<LineId, number>> = {};
  const headings: Record<number, string> = {};
  let row = FIRST;
  for (const l of LINES) {
    if (l.heading) headings[row++] = l.heading;
    rowOf[l.id] = row++;
  }
  const last = row - 1, MONTHS = 'Profit and loss by month';
  const build = (name: string, columns: { title: string; amounts: Amounts; formula?: (rowNumber: number, col: string) => string }[]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', xSplit: 1, ySplit: FIRST - 1 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    ws.getColumn(1).width = 36;
    ws.getCell('A1').value = `UNICSMED profit and loss: ${scenarioName}`;
    ws.getCell('A1').font = { ...FONT, bold: true, size: 14 };
    ws.getCell('A2').value = 'RM, before company tax. Build and setup costs are counted when paid. Patients pay nurses directly, so visit fees are not UNICSMED revenue.';
    ws.getCell('A2').font = { ...FONT, italic: true, color: { argb: 'FF4A5F7C' } };
    const head = ws.getRow(FIRST - 1);
    head.getCell(1).value = 'RM';
    columns.forEach((c, i) => { head.getCell(i + 2).value = c.title; ws.getColumn(i + 2).width = 14; });
    head.eachCell((c, i) => {
      c.font = { ...FONT, bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF112D4E' } };
      c.alignment = { horizontal: i === 1 ? 'left' : 'right' };
    });
    for (const [n, text] of Object.entries(headings)) { ws.getCell(`A${n}`).value = text; ws.getCell(`A${n}`).font = { ...FONT, bold: true, color: { argb: 'FF3F72AF' } }; }
    for (const l of LINES) {
      const n = rowOf[l.id]!, line = ws.getRow(n);
      line.getCell(1).value = l.label;
      columns.forEach((c, i) => {
        const cell = line.getCell(i + 2), col = letter(i + 2);
        const sum = [...(l.adds ?? []).map((k) => `+${col}${rowOf[k]}`), ...(l.less ?? []).map((k) => `-${col}${rowOf[k]}`)].join('').replace(/^\+/, '');
        const formula = l.kind === 'sum' ? sum : c.formula?.(n, col);
        cell.value = formula ? { formula, result: c.amounts[l.id] } : c.amounts[l.id];
        cell.numFmt = MONEY;
      });
      if (l.kind === 'sum') line.eachCell((c) => { c.font = { ...FONT, bold: true }; c.border = { top: { style: 'thin', color: { argb: 'FF3F72AF' } } }; });
    }
    const ratio = (n: number, label: string, top: LineId) => {
      ws.getCell(n, 1).value = label;
      columns.forEach((c, i) => {
        const col = letter(i + 2), rev = `${col}${rowOf.revenue}`;
        ws.getCell(n, i + 2).value = { formula: `IF(${rev}=0,"",${col}${rowOf[top]}/${rev})`, result: c.amounts.revenue ? c.amounts[top] / c.amounts.revenue : '' };
        ws.getCell(n, i + 2).numFmt = '0%;[Red]-0%';
        ws.getCell(n, i + 2).alignment = { horizontal: 'right' };
      });
    };
    ratio(last + 2, 'Gross profit, share of revenue', 'gross');
    ratio(last + 3, 'Net income, share of revenue', 'result');
    return ws;
  };
  const range = (from: number, to: number) => {
    const cols = months.map((x, i) => (x.m >= from && x.m <= to ? i + 2 : 0)).filter(Boolean);
    return (n: number) => `SUM('${MONTHS}'!${letter(cols[0])}${n}:${letter(cols[cols.length - 1])}${n})`;
  };
  build('Profit and loss', years.map((y, i) => ({
    title: y.name, amounts: y.amounts, formula: i === 0 ? range(-99, 0) : i === 6 ? (n: number) => `SUM(B${n}:G${n})` : range(12 * i - 11, 12 * i),
  })));
  build(MONTHS, months.map((x) => ({ title: x.m < 1 ? `${1 - x.m} before` : `Month ${x.m}`, amounts: x.a })));
}

// A spreadsheet with only the profit and loss
export async function downloadProfitAndLoss(s: Inputs, r: Result, scenarioName: string) {
  const mod = await import('exceljs');
  const ExcelJS = (mod.default || mod) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  addProfitAndLossSheets(wb, s, r, scenarioName);
  const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `UNICSMED_Profit_and_loss_${scenarioName.replace(/[^a-zA-Z0-9]+/g, '_')}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
