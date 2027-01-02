import type { Inputs, Month } from '../engine.ts';
import { PARTNER_SPREAD } from '../engine.ts';
import type { Result } from './pageFigures.ts';
import { monthAmounts } from './profitAndLoss.ts';
import { band, BLUE, EXAMPLE_MONTH, fill, FIRST, FONT, heading, INPUT_SHEET, inputHeading, inputRow, inputSheet, LAST, letter, monthPicker, monthSheet, quote, run, saveWorkbook, stepTable, YELLOW } from './workings.ts';
import type { Column, Figure, Key, Step, Workbook } from './workings.ts';

// A spreadsheet that works out the direct costs again with its own formulas: payment fees, refunds, messages, insurance and partner commission
const INPUT_GROUPS: [string, Key[]][] = [
  ['Booking fee', ['bookingFee', 'bookingFeeOnTop', 'basicFee', 'advancedFee', 'specialistFee', 'assessmentFee', 'basicSharePct', 'advancedSharePct', 'visitsPerPatient', 'doctorFee', 'lateCancelPct']],
  ['Costs of each visit', ['gatewayPct', 'gatewayFlat', 'refundPct', 'messaging', 'insurance']],
  ['Subscriptions and partner commission', ['subscription', 'commissionPerSubscriber', 'tier1From', 'tier2From', 'tier3From', 'tier1Pay', 'tier2Pay', 'tier3Pay']],
];
const LABELS: Partial<Record<Key, string>> = {
  bookingFeeOnTop: 'Booking fee is added on top of the visit fee', commissionPerSubscriber: 'Commission is paid for each person (No: one sum for the tier)',
  tier1From: 'Tier 1 starts at, people', tier2From: 'Tier 2 starts at, people', tier3From: 'Tier 3 starts at, people', tier1Pay: 'Tier 1 commission', tier2Pay: 'Tier 2 commission', tier3Pay: 'Tier 3 commission',
};
const ROW = {} as Record<Key, number>; // where each input sits on the sheet
let next = 5;
const GROUP_ROWS = INPUT_GROUPS.map(([title, keys]) => {
  const at = next++;
  for (const k of keys) ROW[k] = next++;
  next++;
  return { title, keys, at };
});
const SPREAD_ROW = next; // heading, then one row for each group of partners
const inp = (k: Key) => `'${INPUT_SHEET}'!$B$${ROW[k]}`;
const spread = (g: number, col: 'B' | 'C') => `'${INPUT_SHEET}'!$${col}$${SPREAD_ROW + 2 + g}`;
const VISIT = 'Cost per visit', MONTHS = 'Direct costs by month', PARTNERS = 'Partner commission';
const GROUP_NAMES = ['Most active partners', 'Middle partners', 'Least active partners'];

interface VisitRow { key: string; label: string; how: string; nurse: [string, number]; doctor: [string, number]; total?: boolean }
const visitRowNumber = (i: number) => 5 + i;

// One finished visit, for a nurse and for a doctor
function visitRows(s: Inputs): VisitRow[] {
  const rows: VisitRow[] = [];
  const cell = (key: string, col: string) => `${col}${visitRowNumber(rows.findIndex((r) => r.key === key))}`;
  const got = (key: string, kind: 'nurse' | 'doctor') => rows.find((r) => r.key === key)![kind][1];
  const add = (key: string, label: string, how: string, f: (c: (k: string) => string, kind: 'nurse' | 'doctor') => string, v: (g: (k: string) => number, kind: 'nurse' | 'doctor') => number, more: Partial<VisitRow> = {}) =>
    rows.push({ key, label, how, nurse: [f((k) => cell(k, 'C'), 'nurse'), v((k) => got(k, 'nurse'), 'nurse')], doctor: [f((k) => cell(k, 'D'), 'doctor'), v((k) => got(k, 'doctor'), 'doctor')], ...more });
  const basic = `MIN(1,${inp('basicSharePct')})`, advanced = `MIN(1-${basic},${inp('advancedSharePct')})`;
  const b = Math.min(1, s.basicSharePct / 100), a = Math.min(1 - b, s.advancedSharePct / 100), visits = Math.max(1, s.visitsPerPatient), late = Math.min(0.95, s.lateCancelPct / 100);
  add('fee', 'Average visit fee, RM', 'Nurse: first assessment and follow-ups, averaged over a patient\u2019s visits. Doctor: the doctor visit fee',
    (_c, kind) => (kind === 'doctor' ? inp('doctorFee') : `(${inp('assessmentFee')}+(${basic}*${inp('basicFee')}+${advanced}*${inp('advancedFee')}+(1-${basic}-${advanced})*${inp('specialistFee')})*(MAX(1,${inp('visitsPerPatient')})-1))/MAX(1,${inp('visitsPerPatient')})`),
    (_g, kind) => (kind === 'doctor' ? s.doctorFee : (s.assessmentFee + (b * s.basicFee + a * s.advancedFee + (1 - b - a) * s.specialistFee) * (visits - 1)) / visits));
  add('booking', 'Booking fee paid online, RM', 'The booking fee. If it is part of the bill, it is never more than the visit fee',
    (c) => `IF(${inp('bookingFeeOnTop')}="Yes",${inp('bookingFee')},MIN(${inp('bookingFee')},${c('fee')}))`, (g) => (s.bookingFeeOnTop ? s.bookingFee : Math.min(s.bookingFee, g('fee'))));
  add('late', 'Late cancellations for each finished visit', 'Late % \u00F7 (100% \u2212 late %)', () => `MIN(0.95,${inp('lateCancelPct')})/(1-MIN(0.95,${inp('lateCancelPct')}))`, () => late / (1 - late));
  add('online', 'All booking fees paid online, RM', 'Booking fee \u00D7 (1 + late cancellations)', (c) => `${c('booking')}*(1+${c('late')})`, (g) => g('booking') * (1 + g('late')));
  add('percentFee', 'Payment fee, percentage part, RM', 'Paid online \u00D7 payment fee %', (c) => `${c('online')}*${inp('gatewayPct')}`, (g) => g('online') * s.gatewayPct / 100);
  add('flatFee', 'Payment fee, flat part, RM', 'Number of payments \u00D7 flat fee', (c) => `IF(${c('booking')}>0,(1+${c('late')})*${inp('gatewayFlat')},0)`, (g) => (g('booking') > 0 ? (1 + g('late')) * s.gatewayFlat : 0));
  add('payment', 'PAYMENT FEES, RM', 'Percentage part + flat part', (c) => `${c('percentFee')}+${c('flatFee')}`, (g) => g('percentFee') + g('flatFee'), { total: true });
  add('refunds', 'REFUNDS, RM', 'Booking fee \u00D7 refund %', (c) => `${c('booking')}*${inp('refundPct')}`, (g) => g('booking') * s.refundPct / 100, { total: true });
  add('messages', 'MESSAGES, RM', 'WhatsApp, codes and maps', () => inp('messaging'), () => s.messaging, { total: true });
  add('insurance', 'VISIT INSURANCE, RM', 'Insurance and incident reserve', () => inp('insurance'), () => s.insurance, { total: true });
  add('all', 'DIRECT COST OF A VISIT, RM', 'Payment fees + refunds + messages + insurance', (c) => ['payment', 'refunds', 'messages', 'insurance'].map(c).join('+'), (g) => g('payment') + g('refunds') + g('messages') + g('insurance'), { total: true });
  return rows;
}

// The direct costs as worked out here, without using the app's own costs
export function directCosts(s: Inputs, r: Result) {
  const visit = visitRows(s), per = (key: string, kind: 'nurse' | 'doctor') => visit.find((x) => x.key === key)![kind][1];
  const perCell = (key: string, kind: 'nurse' | 'doctor') => `'${VISIT}'!$${kind === 'nurse' ? 'C' : 'D'}$${visitRowNumber(visit.findIndex((x) => x.key === key))}`;
  const month = (m: number): Month => r.months.find((x) => x.m === m)!;
  const P = (key: string) => letter(3 + partners.findIndex((c) => c.key === key)), C = (key: string) => letter(3 + costs.findIndex((c) => c.key === key));

  const partners: Column[] = [
    { key: 'partners', group: 'From the app', title: 'Partners', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => month(m).partners },
    { key: 'people', group: 'From the app', title: 'People they brought', how: 'Nurses and doctors still paying the subscription', app: true, formula: () => '', value: (_c, _b, m) => month(m).partnerSubscribers },
    ...PARTNER_SPREAD.flatMap(([share, brought], g): Column[] => [
      { key: `count${g}`, group: GROUP_NAMES[g], title: 'Partners in this group', how: 'Partners \u00D7 group share', formula: (n) => `${P('partners')}${n}*${spread(g, 'B')}`, value: (c) => c.partners * share },
      { key: `each${g}`, group: GROUP_NAMES[g], title: 'People for each partner', how: 'People \u00D7 share they bring \u00F7 partners in this group', formula: (n) => `IF(${P(`count${g}`)}${n}>0,${P('people')}${n}*${spread(g, 'C')}/${P(`count${g}`)}${n},0)`, value: (c) => (c[`count${g}`] > 0 ? c.people * brought / c[`count${g}`] : 0) },
      { key: `tier${g}`, group: GROUP_NAMES[g], title: 'Tier reached', how: '0 means too few people to earn', whole: true, formula: (n) => { const x = `${P(`each${g}`)}${n}`; return `IF(${x}>=${inp('tier3From')},3,IF(${x}>=${inp('tier2From')},2,IF(${x}>=${inp('tier1From')},1,0)))`; },
        value: (c) => { const x = c[`each${g}`]; return x >= s.tier3From ? 3 : x >= s.tier2From ? 2 : x >= s.tier1From ? 1 : 0; } },
      { key: `pay${g}`, group: GROUP_NAMES[g], title: 'Each partner earns, RM', how: 'Tier commission, never more than the subscriptions', formula: (n) => { const t = `${P(`tier${g}`)}${n}`, x = `${P(`each${g}`)}${n}`; return `MIN(IF(${t}=0,0,INDEX('${INPUT_SHEET}'!$B$${ROW.tier1Pay}:$B$${ROW.tier3Pay},MAX(1,${t})))*IF(${inp('commissionPerSubscriber')}="Yes",${x},1),${inp('subscription')}*${x})`; },
        value: (c) => Math.min([0, s.tier1Pay, s.tier2Pay, s.tier3Pay][c[`tier${g}`]] * (s.commissionPerSubscriber ? c[`each${g}`] : 1), s.subscription * c[`each${g}`]) },
      { key: `cost${g}`, group: GROUP_NAMES[g], title: 'Group total, RM', how: 'Partners in this group \u00D7 what each earns', formula: (n) => `${P(`count${g}`)}${n}*${P(`pay${g}`)}${n}`, value: (c) => c[`count${g}`] * c[`pay${g}`] },
    ]),
    { key: 'total', group: 'All partners', title: 'TOTAL commission, RM', how: 'The three groups added up', formula: (n) => `${P('cost0')}${n}+${P('cost1')}${n}+${P('cost2')}${n}`, value: (c) => c.cost0 + c.cost1 + c.cost2 },
  ];
  const partnerRows = run(partners);

  const byVisits = (key: string, title: string, how: string): Column => ({
    key, group: 'Direct costs, RM', title, how,
    formula: (n) => `${C('nurse')}${n}*${perCell(key, 'nurse')}+${C('doctor')}${n}*${perCell(key, 'doctor')}`, value: (c) => c.nurse * per(key, 'nurse') + c.doctor * per(key, 'doctor'),
  });
  const costs: Column[] = [
    { key: 'nurse', group: 'From the app', title: 'Nurse visits', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => month(m).ftVisits + month(m).ptVisits },
    { key: 'doctor', group: 'From the app', title: 'Doctor visits', how: 'Copied from the app', app: true, formula: () => '', value: (_c, _b, m) => month(m).docVisits },
    { key: 'people', group: 'From the app', title: 'Active nurses and doctors', how: 'Each pays the subscription', app: true, formula: () => '', value: (_c, _b, m) => month(m).subscribers },
    byVisits('payment', 'Payment fees on booking fees', 'Visits \u00D7 payment fees per visit'),
    { key: 'subFees', group: 'Direct costs, RM', title: 'Payment fees on subscriptions', how: 'People \u00D7 (subscription \u00D7 fee % + flat fee)', formula: (n) => `IF(${inp('subscription')}>0,${C('people')}${n}*(${inp('subscription')}*${inp('gatewayPct')}+${inp('gatewayFlat')}),0)`, value: (c) => (s.subscription > 0 ? c.people * (s.subscription * s.gatewayPct / 100 + s.gatewayFlat) : 0) },
    byVisits('refunds', 'Refunds', 'Visits \u00D7 refunds per visit'),
    byVisits('messages', 'Messages', 'Visits \u00D7 messages per visit'),
    byVisits('insurance', 'Visit insurance', 'Visits \u00D7 insurance per visit'),
    { key: 'commission', group: 'Direct costs, RM', title: 'Partner commission', how: 'From the Partner commission sheet', formula: (n) => `'${PARTNERS}'!${P('total')}${n}`, value: (_c, _b, m) => partnerRows[m - 1].total },
    { key: 'total', group: 'Direct costs, RM', title: 'TOTAL direct costs', how: 'All six added up', formula: (n) => `SUM(${C('payment')}${n}:${C('commission')}${n})`, value: (c) => c.payment + c.subFees + c.refunds + c.messages + c.insurance + c.commission },
    { key: 'each', group: 'Direct costs, RM', title: 'For each visit', how: 'Total \u00F7 all visits', formula: (n) => `IF(${C('nurse')}${n}+${C('doctor')}${n}=0,0,${C('total')}${n}/(${C('nurse')}${n}+${C('doctor')}${n}))`, value: (c) => (c.nurse + c.doctor > 0 ? c.total / (c.nurse + c.doctor) : 0) },
    { key: 'app', group: 'Check against the app', title: 'App: direct costs', how: 'From the app\u2019s profit and loss', app: true, formula: () => '', value: (_c, _b, m) => monthAmounts(s, r, month(m)).direct },
    { key: 'gap', group: 'Check against the app', title: 'Difference', how: 'Should be 0', formula: (n) => `ROUND(ABS(${C('total')}${n}-${C('app')}${n}),4)`, value: (c) => +Math.abs(c.total - c.app).toFixed(4) },
  ];
  return { visit, partners, partnerRows, costs, costRows: run(costs), perCell, per, P, C };
}

const LINES: [string, string][] = [['payment', 'Payment fees on booking fees'], ['subFees', 'Payment fees on subscriptions'], ['refunds', 'Refunds'], ['messages', 'Messages'], ['insurance', 'Visit insurance'], ['commission', 'Partner commission'], ['total', 'Total direct costs']];

export function addDirectCostSheets(wb: Workbook, s: Inputs, r: Result, scenarioName: string) {
  const d = directCosts(s, r), { C, P, per, perCell } = d;
  const ws = wb.addWorksheet('How it works', { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  heading(ws, `How the direct costs are worked out: ${scenarioName}`, 'Type any month from 1 to 60 in the yellow cell to see it worked out.');
  [38, 78, 14, 14, 14, 14, 14, 14].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  monthPicker(ws);
  const M = EXAMPLE_MONTH - 1;
  const cost = (key: string, places = 2): Figure => ({ f: `INDEX('${MONTHS}'!$${C(key)}$${FIRST}:$${C(key)}$${LAST},$B$4)`, v: d.costRows[M][key], places });
  const part = (key: string, places = 2): Figure => ({ f: `INDEX('${PARTNERS}'!$${P(key)}$${FIRST}:$${P(key)}$${LAST},$B$4)`, v: d.partnerRows[M][key], places });
  const one = (key: string, kind: 'nurse' | 'doctor' = 'nurse', places = 2): Figure => ({ f: perCell(key, kind), v: per(key, kind), places });
  const set = (k: Key, places = 2): Figure => ({ f: inp(k), v: s[k] as number, places });
  const pc = (k: Key): Figure => ({ f: `100*${inp(k)}`, v: s[k] as number, places: 1 });
  const visits = (key: string): (string | Figure)[] => [cost('nurse', 1), ' nurse visits \u00D7 RM', one(key), ' + ', cost('doctor', 1), ' doctor visits \u00D7 RM', one(key, 'doctor')];
  const steps: Step[] = [
    'One nurse visit, RM',
    ['Payment fees', ['RM', one('online'), ' paid online \u00D7 ', pc('gatewayPct'), '% + RM', one('flatFee'), ' flat fee, with late cancellations'], one('payment')],
    ['Refunds', ['RM', one('booking'), ' booking fee \u00D7 ', pc('refundPct'), '% refunded'], one('refunds')],
    ['Messages and visit insurance', ['RM', set('messaging'), ' + RM', set('insurance')], { f: `(${perCell('messages', 'nurse')}+${perCell('insurance', 'nurse')})`, v: s.messaging + s.insurance, places: 2 }],
    ['Total for one nurse visit', ['RM', one('payment'), ' + RM', one('refunds'), ' + RM', one('messages'), ' + RM', one('insurance')], one('all')],
    'The whole month, RM',
    ['Payment fees on booking fees', visits('payment'), cost('payment', 0)],
    ['Payment fees on subscriptions', [cost('people', 1), ' nurses and doctors \u00D7 (RM', set('subscription'), ' \u00D7 ', pc('gatewayPct'), '% + RM', set('gatewayFlat'), ')'], cost('subFees', 0)],
    ['Refunds', visits('refunds'), cost('refunds', 0)],
    ['Messages', visits('messages'), cost('messages', 0)],
    ['Visit insurance', visits('insurance'), cost('insurance', 0)],
    ['Partner commission', ['RM', part('cost0', 0), ' most active + RM', part('cost1', 0), ' middle + RM', part('cost2', 0), ' least active partners'], cost('commission', 0)],
    ['Total direct costs', ['The six lines above'], cost('total', 0)],
    ['Direct cost for each visit', ['RM', cost('total', 0), ' \u00F7 ', { f: `(${cost('nurse').f}+${cost('doctor').f})`, v: d.costRows[M].nurse + d.costRows[M].doctor, places: 0 }, ' visits'], cost('each')],
  ];
  let row = stepTable(ws, 6, steps) + 1;
  band(ws, row, ['Each year, RM', '', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Total']);
  for (let n = 3; n <= 8; n++) ws.getCell(row, n).alignment = { horizontal: 'right' };
  for (const [key, label] of LINES) {
    row++;
    const bold = key === 'total', col = C(key);
    ws.getCell(row, 1).value = label;
    ws.getCell(row, 1).font = { ...FONT, bold };
    for (let y = 1; y <= 6; y++) {
      const c = ws.getCell(row, y + 2), sum = (from: number, to: number) => d.costRows.slice(from, to).reduce((t, x) => t + x[key], 0);
      c.value = y < 6 ? { formula: `SUMIFS('${MONTHS}'!$${col}$${FIRST}:$${col}$${LAST},'${MONTHS}'!$B$${FIRST}:$B$${LAST},${y})`, result: sum(12 * y - 12, 12 * y) } : { formula: `SUM(C${row}:G${row})`, result: sum(0, 60) };
      c.numFmt = '#,##0;-#,##0;0';
      c.font = { ...FONT, bold: bold || y === 6 };
    }
    if (bold) for (let n = 1; n <= 8; n++) ws.getCell(row, n).border = { top: { style: 'thin', color: { argb: BLUE } } };
  }
  row += 2;
  const same = 'Matches the app\u2019s profit and loss in all 60 months', differs = 'Does not match the app. This is expected if you changed a yellow cell on "Inputs used"';
  ws.getCell(row, 1).value = 'Check against the app';
  ws.getCell(row, 2).value = { formula: `IF(MAX('${MONTHS}'!${C('gap')}${FIRST}:${C('gap')}${LAST})<0.001,${quote(same)},${quote(differs)})`, result: Math.max(...d.costRows.map((x) => x.gap)) < 0.001 ? same : differs };
  for (const n of [1, 2]) ws.getCell(row, n).font = { ...FONT, bold: true };
  row += 2;
  inputHeading(ws, row, 'Good to know');
  for (const t of [
    'Payment fees and refunds apply only to money paid online: booking fees and subscriptions. Patients pay the rest directly to nurses.',
    'The nurse\u2019s or doctor\u2019s share of the booking fee is not a cost here. It is their money, and UNICSMED passes it on.',
    'The cost of dressings is not here. The profit and loss shows only the margin UNICSMED makes on them.',
    'Visits, nurses and partners are copied from the app, so they do not change when you change an input here.',
    'There are no direct costs before launch.',
  ]) { ws.getCell(++row, 1).value = `\u2022 ${t}`; ws.getCell(row, 1).font = FONT; }

  // The inputs these sheets use
  const wi = inputSheet(wb, scenarioName);
  for (const g of GROUP_ROWS) {
    inputHeading(wi, g.at, g.title);
    for (const k of g.keys) inputRow(wi, ROW[k], s, k, LABELS[k], ['Yes', 'No']);
  }
  inputHeading(wi, SPREAD_ROW, 'How evenly partners bring people (assumed, built into the app)');
  ['Group', 'Partners', 'People they bring'].forEach((t, i) => {
    const c = wi.getCell(SPREAD_ROW + 1, i + 1);
    c.value = t;
    c.font = { ...FONT, italic: true };
    c.alignment = i === 1 ? { horizontal: 'right' } : { horizontal: 'left', indent: i ? 1 : 0 };
  });
  PARTNER_SPREAD.forEach((pair, g) => {
    wi.getCell(SPREAD_ROW + 2 + g, 1).value = GROUP_NAMES[g];
    wi.getCell(SPREAD_ROW + 2 + g, 1).font = FONT;
    pair.forEach((v, i) => {
      const c = wi.getCell(SPREAD_ROW + 2 + g, i + 2);
      c.value = v;
      c.numFmt = '0%';
      c.fill = fill(YELLOW);
      c.font = { ...FONT, color: { argb: 'FF0000FF' } };
      c.alignment = i ? { horizontal: 'left', indent: 1 } : { horizontal: 'right' };
    });
  });

  // One finished visit
  const wv = wb.addWorksheet(VISIT, { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1 } });
  heading(wv, `Direct cost of one finished visit: ${scenarioName}`, 'Every figure is a live formula. Click a cell to see it.');
  [44, 92, 14, 14].forEach((w, i) => { wv.getColumn(i + 1).width = w; });
  band(wv, 4, ['Step', 'How it is worked out', 'Nurse', 'Doctor']);
  for (const n of [3, 4]) wv.getCell(4, n).alignment = { horizontal: 'right' };
  d.visit.forEach((x, i) => {
    const n = visitRowNumber(i);
    wv.getCell(n, 1).value = x.label;
    wv.getCell(n, 2).value = x.how;
    [x.nurse, x.doctor].forEach(([formula, result], j) => { wv.getCell(n, j + 3).value = { formula, result }; wv.getCell(n, j + 3).numFmt = x.key === 'late' ? '0.0000' : '#,##0.00'; });
    for (const c of [1, 2, 3, 4]) {
      wv.getCell(n, c).font = { ...FONT, bold: !!x.total && c !== 2, ...(c === 2 ? { color: { argb: 'FF4A5F7C' } } : {}) };
      if (x.key === 'all') wv.getCell(n, c).border = { top: { style: 'thin', color: { argb: BLUE } } };
    }
  });

  const note = 'Grey figures are copied from the app. Every other figure is a live formula. Click a cell to see it.';
  monthSheet(wb, MONTHS, `Direct costs each month, RM: ${scenarioName}`, note, d.costs, d.costRows);
  monthSheet(wb, PARTNERS, `Partner commission each month, RM: ${scenarioName}`, note, d.partners, d.partnerRows);
}

export const downloadDirectCosts = (s: Inputs, r: Result, scenarioName: string) =>
  saveWorkbook(`UNICSMED Direct costs ${scenarioName}`, (wb) => addDirectCostSheets(wb, s, r, scenarioName));
