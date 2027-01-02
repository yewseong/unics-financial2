import { Inputs } from '../engine.ts';
import { SimulationResult, AssumptionsMetadataMap, RiskResult } from '../types.ts';
import { INPUT_CATEGORIES } from '../constants/presets.ts';
import { checkViabilityTests } from './viability.ts';
import { addProfitAndLossSheets } from './profitAndLoss.ts';

const RM_FMT = '"RM" #,##0;[Red]"-RM" #,##0';
const RM_CENTS_FMT = '"RM" #,##0.00;[Red]"-RM" #,##0.00';
const PCT_FMT = '0.0%';

export async function exportSimulatorToExcel(
  inputs: Inputs,
  result: SimulationResult,
  metadata: AssumptionsMetadataMap,
  scenarioName: string,
  riskData?: RiskResult | null,
  uncertaintyLabel: string = 'Informed estimates'
) {
  // Dynamic import of exceljs per Prompt 8 Item 28
  const ExcelJSModule = await import('exceljs');
  const ExcelJS = (ExcelJSModule.default || ExcelJSModule) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'UNICSMED Simulator';
  wb.created = new Date();

  const dateStr = new Date().toLocaleDateString('en-MY', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  let estimateCount = 0;
  let quoteCount = 0;
  let pilotCount = 0;
  Object.values(metadata).forEach((m) => {
    if (m.source === 'Estimate') estimateCount++;
    else if (m.source === 'Quote received') quoteCount++;
    else if (m.source === 'Pilot result') pilotCount++;
  });

  const keptPerVisit = result.keptPerVisit;
  const m12 = result.months.find((m) => m.m === 12);
  const m12Earnings = m12 ? m12.ftEarnings : 0;

  const { allTests, allPassed, verdict } = checkViabilityTests(inputs, result);

  // -------------------------------------------------------------
  // Sheet 1: Summary
  // -------------------------------------------------------------
  const wsSummary = wb.addWorksheet('Summary');
  wsSummary.columns = [
    { width: 42 },
    { width: 26 },
    { width: 36 },
  ];

  wsSummary.addRow(['UNICSMED VIABILITY SIMULATOR - STRATEGIC SUMMARY']);
  wsSummary.addRow(['Scenario Name', scenarioName]);
  wsSummary.addRow(['Report Date', dateStr]);
  wsSummary.addRow(['Currency', 'MYR (Malaysian Ringgit - RM)']);
  wsSummary.addRow(['Uncertainty Level', uncertaintyLabel]);
  wsSummary.addRow([]);

  wsSummary.addRow(['COMMERCIAL VERDICT', verdict]);
  wsSummary.addRow([
    'Verdict Detail',
    result.npv < 0
      ? `Falls short of the required ${inputs.requiredReturnPct}% annual return.`
      : allPassed
      ? 'Meets all 8 commercial viability tests.'
      : 'Positive return achieved, but specific operational checkpoints require adjustment before launch.',
  ]);
  wsSummary.addRow([]);

  wsSummary.addRow(['CORE METRICS', 'VALUE', 'BENCHMARK / CONTEXT']);
  const rKept = wsSummary.addRow(['Kept per Visit', keptPerVisit, `Patient pays RM${Math.round(result.unit.patientPays)}`]);
  rKept.getCell(2).numFmt = RM_CENTS_FMT;

  wsSummary.addRow(['Visits / Month to Break Even in Year 3', result.breakEvenVisits[2] !== null ? Math.round(result.breakEvenVisits[2]!) : 'Never', 'Operating breakeven volume in Y3']);
  wsSummary.addRow(['Visits / Month to Break Even in Year 1', result.breakEvenVisits[0] !== null ? Math.round(result.breakEvenVisits[0]!) : 'Never', 'Operating breakeven volume in Y1']);
  wsSummary.addRow(['First Profit Month', result.firstProfitMonth !== null ? `Month ${result.firstProfitMonth}` : 'Never', 'First month with positive net']);
  wsSummary.addRow(['Sustained Break-Even Month', result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never', 'Target: ≤ Month 36']);
  wsSummary.addRow(['Capital Payback Month', result.paybackMonth !== null ? `Month ${result.paybackMonth}` : 'Never', 'Cumulative cash recovery']);

  const rFund = wsSummary.addRow(['Deepest Funding Needed', Math.round(result.fundingNeeded), 'Maximum cumulative deficit']);
  rFund.getCell(2).numFmt = RM_FMT;

  const rCommitted = wsSummary.addRow(['Committed Funding', inputs.funding, 'Capital allocated by UNICSMED']);
  rCommitted.getCell(2).numFmt = RM_FMT;

  const rVariance = wsSummary.addRow(['Funding Variance', Math.round(inputs.funding - result.fundingNeeded), inputs.funding >= result.fundingNeeded ? 'Surplus (Covered)' : 'Deficit']);
  rVariance.getCell(2).numFmt = RM_FMT;

  const rCash = wsSummary.addRow(['5-Year Net Cash', Math.round(result.fiveYearCash), 'Cumulative cash at Month 60']);
  rCash.getCell(2).numFmt = RM_FMT;

  const rDiscounted = wsSummary.addRow(['Discounted 5-Year Return', Math.round(result.npv), `Discounted at ${inputs.requiredReturnPct}% target return`]);
  rDiscounted.getCell(2).numFmt = RM_FMT;

  const rLost = wsSummary.addRow(['Visits Lost to Shortage (%)', result.lostPct / 100, 'Target: ≤ 5.0%']);
  rLost.getCell(2).numFmt = PCT_FMT;

  wsSummary.addRow(['5-Year Payback Probability', riskData ? riskData.positiveChanceText : 'N/A', `Based on 2,000 risk simulation runs (${uncertaintyLabel})`]);
  wsSummary.addRow([]);

  wsSummary.addRow(['ASSUMPTIONS RIGOR', 'COUNT', 'SHARE']);
  wsSummary.addRow(['Still Estimates', estimateCount, `${Math.round((estimateCount / Object.keys(metadata).length) * 100)}%`]);
  wsSummary.addRow(['Quotes Received', quoteCount, `${Math.round((quoteCount / Object.keys(metadata).length) * 100)}%`]);
  wsSummary.addRow(['Pilot Results', pilotCount, `${Math.round((pilotCount / Object.keys(metadata).length) * 100)}%`]);
  wsSummary.addRow([]);

  wsSummary.addRow(['EIGHT VIABILITY TESTS SCORECARD', 'STATUS', 'ACTUAL RESULT', 'TARGET RULE']);
  wsSummary.addRow(['1. Each visit makes money', allTests[0].passed ? 'PASS' : 'FAIL', `RM${keptPerVisit.toFixed(2)}/visit`, 'Kept per visit > RM0']);
  wsSummary.addRow(['2. Patient value ≥ 3× conversion cost', allTests[1].passed ? 'PASS' : 'FAIL', `RM${result.patientValue.toFixed(2)} vs RM${(3 * inputs.patientCost).toFixed(2)}`, 'Value ≥ 3× conversion cost']);
  wsSummary.addRow(['3. Monthly break-even ≤ 36 mos', allTests[2].passed ? 'PASS' : 'FAIL', result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never', 'Break-even ≤ Month 36']);
  wsSummary.addRow(['4. Committed funding covers deepest point', allTests[3].passed ? 'PASS' : 'FAIL', `RM${Math.round(result.fundingNeeded).toLocaleString()} vs RM${inputs.funding.toLocaleString()}`, 'Funding ≥ Deepest deficit']);
  wsSummary.addRow(['5. Beats required annual return', allTests[4].passed ? 'PASS' : 'FAIL', `RM${Math.round(result.npv).toLocaleString()}`, 'Return on capital ≥ RM0']);
  wsSummary.addRow(['6. Providers earn enough to stay', allTests[5].passed ? 'PASS' : 'FAIL', `Nurse RM${result.kinds.nurse.providerKeeps.toFixed(2)} (min RM${inputs.minNursePay})`, 'Provider keeps ≥ minimum pay']);
  wsSummary.addRow(['7. Full-timers earn living by M12', allTests[6].passed ? 'PASS' : 'FAIL', `RM${Math.round(m12Earnings)}/mo vs RM${inputs.ftIncome}`, 'M12 earnings ≥ target']);
  wsSummary.addRow(['8. Enough providers for patients', allTests[7].passed ? 'PASS' : 'FAIL', `${result.lostPct.toFixed(1)}% lost`, 'Lost visits ≤ 5.0%']);

  // -------------------------------------------------------------
  // Sheet 2: Assumptions (All 90 inputs across 15 groups)
  // -------------------------------------------------------------
  const wsAssumptions = wb.addWorksheet('Assumptions');
  wsAssumptions.columns = [
    { width: 28 },
    { width: 36 },
    { width: 22 },
    { width: 16 },
    { width: 12 },
    { width: 14 },
    { width: 18 },
    { width: 44 },
  ];

  wsAssumptions.addRow(['Group', 'Parameter Name', 'Internal Key', 'Current Value', 'Unit', 'Base Value', 'Source Status', 'Rationale / Notes']);

  INPUT_CATEGORIES.forEach((cat) => {
    cat.fields.forEach((f) => {
      const curVal = inputs[f.key] as number;
      const meta = metadata[f.key] || { source: 'Estimate', note: '' };
      const row = wsAssumptions.addRow([
        cat.title,
        f.label,
        f.key,
        curVal,
        f.unit || 'count',
        f.base,
        meta.source,
        meta.note || f.helpText,
      ]);
      if (f.unit === 'RM') {
        row.getCell(4).numFmt = RM_FMT;
        row.getCell(6).numFmt = RM_FMT;
      }
    });

    cat.choices?.forEach((c) => {
      const curVal = inputs[c.key];
      const selectedOption = c.options.find((opt) => opt.value === curVal)?.label || String(curVal);
      const baseOption = c.options.find((opt) => opt.value === c.base)?.label || String(c.base);
      const meta = metadata[c.key] || { source: 'Estimate', note: '' };
      wsAssumptions.addRow([
        cat.title,
        c.label,
        c.key,
        selectedOption,
        'choice',
        baseOption,
        meta.source,
        meta.note || c.helpText || '',
      ]);
    });
  });

  // -------------------------------------------------------------
  // Sheet 3: Monthly figures
  // -------------------------------------------------------------
  const wsMonthly = wb.addWorksheet('Monthly figures');
  wsMonthly.columns = [
    { width: 16 }, // Month
    { width: 16 }, // Phase
    { width: 14 }, // Paid Patients
    { width: 14 }, // Unpaid Patients
    { width: 14 }, // New Patients
    { width: 14 }, // Demand
    { width: 14 }, // Visits
    { width: 12 }, // FT Visits
    { width: 12 }, // PT Visits
    { width: 12 }, // Doc Visits
    { width: 12 }, // FT
    { width: 12 }, // PT
    { width: 12 }, // Doctors
    { width: 12 }, // New Nurses
    { width: 14 }, // Partner Nurses
    { width: 14 }, // Active Partners
    { width: 14 }, // Partner Visits
    { width: 18 }, // Partner Commission
    { width: 12 }, // FT Booked
    { width: 12 }, // PT Booked
    { width: 14 }, // Doc Booked
    { width: 12 }, // Visits Lost
    { width: 10 }, // Hires
    { width: 18 }, // Billings
    { width: 18 }, // Income
    { width: 16 }, // Visit Costs
    { width: 18 }, // Patient Mkt
    { width: 18 }, // Nurse Recr
    { width: 16 }, // FT Payroll
    { width: 18 }, // Core Team
    { width: 16 }, // Office
    { width: 16 }, // Hosting
    { width: 16 }, // Other
    { width: 16 }, // One-Off
    { width: 18 }, // Monthly Net
    { width: 20 }, // Cumulative Cash
  ];

  wsMonthly.addRow([
    'Month',
    'Phase',
    'Paid Patients',
    'Unpaid Patients',
    'New Patients',
    'Demand (Visits)',
    'Completed Visits',
    'FT Visits',
    'PT Visits',
    'Doctor Visits',
    'Full-timers (FT)',
    'Part-timers (PT)',
    'Doctors',
    'New Nurses',
    'Partner Nurses',
    'Active Partners',
    'Paying Subscribers',
    'Partner Commission',
    'FT Booked (%)',
    'PT Booked (%)',
    'Doctor Booked (%)',
    'Visits Lost',
    'Hires',
    'Booking Fees Paid Online',
    'UNICSMED Income incl. Subscriptions',
    'Visit Costs',
    'Patient Marketing',
    'Nurse Recruitment',
    'Paid Out to Nurses & Doctors',
    'Core Team & Hires',
    'Office Rent & Utilities',
    'Hosting',
    'Insurance & Overhead',
    'One-Off Setup',
    'Monthly Net',
    'Cumulative Cash',
  ]);

  result.months.forEach((m) => {
    const isPreLaunch = m.m <= 0;
    const lostVisits = Math.max(0, m.lostOfficeHours + m.lostAfterHours + m.lostDoctor);
    const row = wsMonthly.addRow([
      isPreLaunch ? `Pre-Launch M${m.m}` : `Month ${m.m}`,
      isPreLaunch ? 'Pre-Launch Setup' : 'Operations',
      Math.round(m.paidPatients),
      Math.round(m.freePatients),
      Math.round(m.newPatients),
      Math.round(m.demand),
      Math.round(m.visits),
      Math.round(m.ftVisits),
      Math.round(m.ptVisits),
      Math.round(m.docVisits),
      parseFloat(m.ft.toFixed(1)),
      parseFloat(m.pt.toFixed(1)),
      parseFloat(m.doctors.toFixed(1)),
      parseFloat(m.newNurses.toFixed(1)),
      parseFloat(m.partnerNurses.toFixed(1)),
      parseFloat(m.partners.toFixed(1)),
      Math.round(m.subscribers),
      Math.round(m.affiliate),
      Math.round(m.ftBooked * 100),
      Math.round(m.ptBooked * 100),
      Math.round(m.docBooked * 100),
      Math.round(lostVisits),
      m.hires,
      Math.round(m.billings),
      Math.round(m.income),
      Math.round(m.visitCosts),
      Math.round(m.patientMarketing),
      Math.round(m.nurseMarketing),
      Math.round(m.payFt + m.payPt + m.payDoc),
      Math.round(m.team),
      Math.round(m.office),
      Math.round(m.hosting),
      Math.round(m.other),
      Math.round(m.oneOff),
      Math.round(m.net),
      Math.round(m.cumulative),
    ]);

    // Format currency columns as RM
    [18, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36].forEach((colIdx) => {
      row.getCell(colIdx).numFmt = RM_FMT;
    });
  });

  // -------------------------------------------------------------
  // Sheet 4: Five-year result (with Before Launch column)
  // -------------------------------------------------------------
  const wsFiveYear = wb.addWorksheet('Five-year result');
  wsFiveYear.columns = [
    { width: 34 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];

  const preLaunchMonths = result.months.filter((m) => m.m <= 0);
  const year1Months = result.months.filter((m) => m.m >= 1 && m.m <= 12);
  const year2Months = result.months.filter((m) => m.m >= 13 && m.m <= 24);
  const year3Months = result.months.filter((m) => m.m >= 25 && m.m <= 36);
  const year4Months = result.months.filter((m) => m.m >= 37 && m.m <= 48);
  const year5Months = result.months.filter((m) => m.m >= 49 && m.m <= 60);

  const sumKey = (list: typeof result.months, key: keyof typeof result.months[0]) =>
    list.reduce((acc, row) => acc + (row[key] as number), 0);

  const fiveYearRows = [
    { label: 'Booking fees paid online', key: 'billings' as const },
    { label: 'Paid directly to nurses and doctors', key: 'direct' as const },
    { label: 'UNICSMED income', key: 'income' as const },
    { label: 'Of which subscriptions', key: 'subscriptions' as const },
    { label: 'Visit costs', key: 'visitCosts' as const },
    { label: 'Patient marketing', key: 'patientMarketing' as const },
    { label: 'Nurse recruitment and onboarding', key: 'nurseMarketing' as const },
    { label: 'Partner commission', key: 'affiliate' as const },

    { label: 'Core team and extra staff', key: 'team' as const },
    { label: 'Office rent and utilities', key: 'office' as const },
    { label: 'Hosting and software', key: 'hosting' as const },
    { label: 'Insurance, accounting and pentest (other)', key: 'other' as const },
    { label: 'One-off setup costs', key: 'oneOff' as const },
    { label: 'Result before tax', key: 'net' as const },
  ];

  wsFiveYear.addRow([
    'Financial Metric',
    'Before Launch',
    'Year 1',
    'Year 2',
    'Year 3',
    'Year 4',
    'Year 5',
    'Total 5-Year',
  ]);

  fiveYearRows.forEach((r) => {
    const row = wsFiveYear.addRow([
      r.label,
      Math.round(sumKey(preLaunchMonths, r.key)),
      Math.round(sumKey(year1Months, r.key)),
      Math.round(sumKey(year2Months, r.key)),
      Math.round(sumKey(year3Months, r.key)),
      Math.round(sumKey(year4Months, r.key)),
      Math.round(sumKey(year5Months, r.key)),
      Math.round(sumKey(result.months, r.key)),
    ]);
    for (let c = 2; c <= 8; c++) {
      row.getCell(c).numFmt = RM_FMT;
    }
  });

  // -------------------------------------------------------------
  // Sheet 5: Milestones, Capacity & Recruitment
  // -------------------------------------------------------------
  const wsCap = wb.addWorksheet('Milestones & Recruitment');
  wsCap.columns = [
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 18 },
  ];

  const milestoneMonths = [3, 6, 12, 24, 36, 60];
  wsCap.addRow(['OPERATING MILESTONES TABLE']);
  wsCap.addRow(['Month', 'New Patients', 'Visits', 'Extra Staff (Hires)', 'Hosting', 'Monthly Net', 'Cumulative Cash']);

  milestoneMonths.forEach((mNum) => {
    const row = result.months.find((m) => m.m === mNum);
    if (row) {
      const addedRow = wsCap.addRow([
        `Month ${row.m}`,
        Math.round(row.newPatients),
        Math.round(row.visits),
        row.hires,
        Math.round(row.hosting),
        Math.round(row.net),
        Math.round(row.cumulative),
      ]);
      addedRow.getCell(5).numFmt = RM_FMT;
      addedRow.getCell(6).numFmt = RM_FMT;
      addedRow.getCell(7).numFmt = RM_FMT;
    }
  });

  wsCap.addRow([]);
  wsCap.addRow(['IS THERE ENOUGH WORK FOR EACH KIND OF PROVIDER?']);
  wsCap.addRow([
    'Month',
    'Full-timers (FT)',
    'FT Booked (%)',
    'FT Monthly Earnings',
    'Part-time Nurses (PT)',
    'PT Booked (%)',
    'Doctors',
    'Doctor Booked (%)',
    'Visits Lost',
  ]);

  milestoneMonths.forEach((mNum) => {
    const row = result.months.find((m) => m.m === mNum);
    if (row) {
      const lost = Math.round(row.lostOfficeHours + row.lostAfterHours + row.lostDoctor);
      const addedRow = wsCap.addRow([
        `Month ${row.m}`,
        parseFloat(row.ft.toFixed(1)),
        Math.round(row.ftBooked * 100),
        Math.round(row.ftEarnings),
        parseFloat(row.pt.toFixed(1)),
        Math.round(row.ptBooked * 100),
        parseFloat(row.doctors.toFixed(1)),
        Math.round(row.docBooked * 100),
        lost,
      ]);
      addedRow.getCell(4).numFmt = RM_FMT;
    }
  });

  wsCap.addRow([]);
  wsCap.addRow(['MONTHLY RECRUITMENT SNAPSHOT']);
  wsCap.addRow([
    'Milestone',
    'Paid Patients',
    'Unpaid Patients',
    'Marketing Spend',
    'New Nurses',
    'Nurses from Partners',
    'Active Partners',
    'Partner Commission',
  ]);

  milestoneMonths.forEach((mNum) => {
    const row = result.months.find((m) => m.m === mNum);
    if (row) {
      const addedRow = wsCap.addRow([
        `Month ${row.m}`,
        Math.round(row.paidPatients),
        Math.round(row.freePatients),
        Math.round(row.patientMarketing),
        parseFloat(row.newNurses.toFixed(1)),
        parseFloat(row.partnerNurses.toFixed(1)),
        parseFloat(row.partners.toFixed(1)),
        Math.round(row.affiliate),
      ]);
      addedRow.getCell(4).numFmt = RM_FMT;
      addedRow.getCell(8).numFmt = RM_FMT;
    }
  });

  // -------------------------------------------------------------
  // Sheet 6: Monthly payouts
  // -------------------------------------------------------------
  const wsPayouts = wb.addWorksheet('Monthly payouts');
  wsPayouts.columns = [10, 18, 18, 14, 14, 16, 26, 26, 22].map((width) => ({ width }));
  wsPayouts.addRow(['Month', 'Full-time nurses', 'Part-time nurses', 'Doctors', 'Partners', 'Total paid out', 'Each full-time nurse earns', 'Each part-time nurse earns', 'Each doctor earns']);
  result.months.filter((m) => m.m >= 1).forEach((m) => {
    const row = wsPayouts.addRow([m.m, m.payFt, m.payPt, m.payDoc, m.affiliate, m.payFt + m.payPt + m.payDoc + m.affiliate, m.ftEarnings, m.ptEarnings, m.docEarnings]);
    for (let c = 2; c <= 9; c++) row.getCell(c).numFmt = RM_FMT;
  });

  // Sheets 7 and 8: profit and loss by year and by month
  addProfitAndLossSheets(wb, inputs, result, scenarioName);

  // Browser download trigger
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const cleanScenarioName = scenarioName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `UNICSMED_Simulator_${cleanScenarioName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
