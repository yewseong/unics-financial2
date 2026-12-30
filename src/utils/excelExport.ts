import * as XLSX from 'xlsx';
import { Inputs } from '../engine.ts';
import { SimulationResult, AssumptionsMetadataMap, RiskResult } from '../types.ts';
import { INPUT_CATEGORIES } from '../constants/presets.ts';

export function exportSimulatorToExcel(
  inputs: Inputs,
  result: SimulationResult,
  metadata: AssumptionsMetadataMap,
  scenarioName: string,
  riskData?: RiskResult | null
) {
  const wb = XLSX.utils.book_new();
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

  const keptPerVisit = result.unit.contribution - result.payrollPerVisit;
  const m12 = result.months.find((m) => m.m === 12);
  const m12Earnings = m12 ? m12.ftEarnings : 0;

  const test1 = keptPerVisit > 0;
  const test2 = result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0;
  const test3 = result.breakEvenMonth !== null && result.breakEvenMonth <= 36;
  const test4 = result.fundingNeeded <= inputs.funding;
  const test5 = result.npv >= 0;
  const test6 = result.kinds.nurse.providerKeeps >= inputs.minNursePay && (inputs.doctorSharePct <= 0 || result.kinds.doctor.providerKeeps >= inputs.minDoctorPay);
  const test7 = inputs.ftSalaried || m12Earnings >= inputs.ftIncome;

  const allTestsPassed = test1 && test2 && test3 && test4 && test5 && test6 && test7;

  let verdict = 'Not viable as set';
  if (result.npv >= 0 && allTestsPassed) {
    verdict = 'Viable';
  } else if (result.npv >= 0) {
    verdict = 'Viable with fixes';
  }

  // -------------------------------------------------------------
  // Sheet 1: Summary
  // -------------------------------------------------------------
  const summaryAoa: (string | number)[][] = [
    ['UNICSMED VIABILITY SIMULATOR - EXECUTIVE SUMMARY'],
    ['Scenario Name', scenarioName],
    ['Report Date', dateStr],
    ['Currency', 'MYR (Malaysian Ringgit - RM)'],
    [],
    ['EXECUTIVE VERDICT', verdict],
    ['Verdict Detail', result.npv < 0
      ? `Falls short of the required ${inputs.requiredReturnPct}% annual return.`
      : allTestsPassed
      ? 'Meets all 7 financial viability tests.'
      : 'Positive return, but requires adjustments to operational hurdles.'],
    [],
    ['CORE METRICS', 'VALUE', 'BENCHMARK / CONTEXT'],
    ['Kept per Visit', Math.round(keptPerVisit * 100) / 100, `Patient pays RM${Math.round(result.unit.patientPays)}`],
    ['Visits / Month to Break Even in Year 3', result.breakEvenVisits[2] !== null ? Math.round(result.breakEvenVisits[2]!) : 'Never', 'Operating breakeven volume in Y3'],
    ['Visits / Month to Break Even in Year 1', result.breakEvenVisits[0] !== null ? Math.round(result.breakEvenVisits[0]!) : 'Never', 'Operating breakeven volume in Y1'],
    ['First Profit Month', result.firstProfitMonth !== null ? `Month ${result.firstProfitMonth}` : 'Never', 'First month with positive net'],
    ['Sustained Break-Even Month', result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never', 'Target: ≤ Month 36'],
    ['Capital Payback Month', result.paybackMonth !== null ? `Month ${result.paybackMonth}` : 'Never', 'Cumulative cash recovery'],
    ['Deepest Funding Needed', Math.round(result.fundingNeeded), 'Maximum cumulative deficit'],
    ['Committed Funding', inputs.funding, 'Capital allocated by UNICSMED'],
    ['Funding Variance', Math.round(inputs.funding - result.fundingNeeded), inputs.funding >= result.fundingNeeded ? 'Surplus (Covered)' : 'Deficit'],
    ['5-Year Net Cash', Math.round(result.fiveYearCash), 'Cumulative cash at Month 60'],
    ['Discounted 5-Year Return (NPV)', Math.round(result.npv), `Discounted at ${inputs.requiredReturnPct}% hurdle rate`],
    ['5-Year Payback Probability', riskData ? riskData.positiveChanceText : 'N/A', 'Based on 2,000 Monte Carlo runs'],
    [],
    ['ASSUMPTIONS RIGOR', 'COUNT', 'SHARE'],
    ['Still Estimates', estimateCount, `${Math.round((estimateCount / Object.keys(metadata).length) * 100)}%`],
    ['Quotes Received', quoteCount, `${Math.round((quoteCount / Object.keys(metadata).length) * 100)}%`],
    ['Pilot Results', pilotCount, `${Math.round((pilotCount / Object.keys(metadata).length) * 100)}%`],
    [],
    ['SEVEN VIABILITY TESTS SCORECARD', 'STATUS', 'ACTUAL RESULT', 'TARGET RULE'],
    ['1. Each visit makes money', test1 ? 'PASS' : 'FAIL', `RM${keptPerVisit.toFixed(2)}/visit`, 'Kept per visit > RM0'],
    ['2. Patient value ≥ 3× marketing', test2 ? 'PASS' : 'FAIL', `RM${result.patientValue.toFixed(2)} vs RM${(3 * inputs.marketingPerPatient).toFixed(2)}`, 'Value ≥ 3× marketing cost'],
    ['3. Monthly break-even ≤ 36 mos', test3 ? 'PASS' : 'FAIL', result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never', 'Break-even ≤ Month 36'],
    ['4. Committed funding covers deepest point', test4 ? 'PASS' : 'FAIL', `RM${Math.round(result.fundingNeeded).toLocaleString()} vs RM${inputs.funding.toLocaleString()}`, 'Funding ≥ Deepest deficit'],
    ['5. Beats required annual return', test5 ? 'PASS' : 'FAIL', `RM${Math.round(result.npv).toLocaleString()}`, 'Discounted return ≥ RM0'],
    ['6. Providers earn enough to stay', test6 ? 'PASS' : 'FAIL', `Nurse RM${result.kinds.nurse.providerKeeps.toFixed(2)} (min RM${inputs.minNursePay})`, 'Provider keeps ≥ minimum pay'],
    ['7. Full-time earnings realistic by M12', test7 ? 'PASS' : 'FAIL', inputs.ftSalaried ? 'Salaried' : `RM${Math.round(m12Earnings)}/mo vs RM${inputs.ftIncome}`, 'M12 earnings ≥ target or salaried'],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);

  // -------------------------------------------------------------
  // Sheet 2: Assumptions (All 70 inputs across 12 groups)
  // -------------------------------------------------------------
  const assumptionsAoa: (string | number)[][] = [
    ['Group', 'Parameter Name', 'Internal Key', 'Current Value', 'Unit', 'Base Value', 'Source Status', 'Rationale / Notes'],
  ];

  INPUT_CATEGORIES.forEach((cat) => {
    cat.fields.forEach((f) => {
      const curVal = inputs[f.key] as number;
      const meta = metadata[f.key] || { source: 'Estimate', note: '' };
      assumptionsAoa.push([
        cat.title,
        f.label,
        f.key,
        curVal,
        f.unit || 'count',
        f.base,
        meta.source,
        meta.note || f.helpText,
      ]);
    });

    cat.choices?.forEach((c) => {
      const curVal = Boolean(inputs[c.key]);
      const meta = metadata[c.key] || { source: 'Estimate', note: '' };
      assumptionsAoa.push([
        cat.title,
        c.label,
        c.key,
        curVal ? c.trueLabel : c.falseLabel,
        'choice',
        c.base ? c.trueLabel : c.falseLabel,
        meta.source,
        meta.note || c.helpText || '',
      ]);
    });
  });

  const wsAssumptions = XLSX.utils.aoa_to_sheet(assumptionsAoa);

  // -------------------------------------------------------------
  // Sheet 3: Monthly figures
  // -------------------------------------------------------------
  const monthlyAoa: (string | number)[][] = [
    [
      'Month',
      'Phase',
      'New Patients',
      'Demand (Visits)',
      'Completed Visits',
      'FT Visits',
      'PT Visits',
      'Doctor Visits',
      'Full-timers (FT)',
      'Part-timers (PT)',
      'Doctors',
      'FT Booked (%)',
      'PT Booked (%)',
      'Doctor Booked (%)',
      'Visits Lost',
      'Hires',
      'Patient Billings (RM)',
      'UNICSMED Income (RM)',
      'Visit Costs (RM)',
      'Marketing & Onboarding (RM)',
      'FT Salaries (RM)',
      'Core Team & Hires (RM)',
      'Office (RM)',
      'Hosting (RM)',
      'Other Overhead (RM)',
      'One-Off Setup (RM)',
      'Monthly Net (RM)',
      'Cumulative Cash (RM)',
    ],
  ];

  result.months.forEach((m) => {
    const isPreLaunch = m.m <= 0;
    const lostVisits = Math.max(0, m.lostOfficeHours + m.lostAfterHours + m.lostDoctor);
    monthlyAoa.push([
      isPreLaunch ? `Pre-Launch M${m.m}` : `Month ${m.m}`,
      isPreLaunch ? 'Pre-Launch Setup' : 'Operations',
      Math.round(m.newPatients),
      Math.round(m.demand),
      Math.round(m.visits),
      Math.round(m.ftVisits),
      Math.round(m.ptVisits),
      Math.round(m.docVisits),
      parseFloat(m.ft.toFixed(1)),
      parseFloat(m.pt.toFixed(1)),
      parseFloat(m.doctors.toFixed(1)),
      Math.round(m.ftBooked * 100),
      Math.round(m.ptBooked * 100),
      Math.round(m.docBooked * 100),
      Math.round(lostVisits),
      m.hires,
      Math.round(m.billings),
      Math.round(m.income),
      Math.round(m.visitCosts),
      Math.round(m.marketing),
      Math.round(m.ftPayroll),
      Math.round(m.team),
      Math.round(m.office),
      Math.round(m.hosting),
      Math.round(m.other),
      Math.round(m.oneOff),
      Math.round(m.net),
      Math.round(m.cumulative),
    ]);
  });

  const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyAoa);

  // -------------------------------------------------------------
  // Sheet 4: Five-year result (P&L Breakdown)
  // -------------------------------------------------------------
  const preLaunchMonths = result.months.filter((m) => m.m <= 0);
  const year1Months = result.months.filter((m) => m.m >= 1 && m.m <= 12);
  const year2Months = result.months.filter((m) => m.m >= 13 && m.m <= 24);
  const year3Months = result.months.filter((m) => m.m >= 25 && m.m <= 36);
  const year4Months = result.months.filter((m) => m.m >= 37 && m.m <= 48);
  const year5Months = result.months.filter((m) => m.m >= 49 && m.m <= 60);

  const sumKey = (list: typeof result.months, key: keyof typeof result.months[0]) =>
    list.reduce((acc, row) => acc + (row[key] as number), 0);

  const fiveYearAoa: (string | number)[][] = [
    [
      'Financial Metric (RM)',
      'Pre-Launch',
      'Year 1',
      'Year 2',
      'Year 3',
      'Year 4',
      'Year 5',
      'Total 5-Year',
    ],
    [
      'Paid by patients',
      Math.round(sumKey(preLaunchMonths, 'billings')),
      Math.round(sumKey(year1Months, 'billings')),
      Math.round(sumKey(year2Months, 'billings')),
      Math.round(sumKey(year3Months, 'billings')),
      Math.round(sumKey(year4Months, 'billings')),
      Math.round(sumKey(year5Months, 'billings')),
      Math.round(sumKey(result.months, 'billings')),
    ],
    [
      'UNICSMED income',
      Math.round(sumKey(preLaunchMonths, 'income')),
      Math.round(sumKey(year1Months, 'income')),
      Math.round(sumKey(year2Months, 'income')),
      Math.round(sumKey(year3Months, 'income')),
      Math.round(sumKey(year4Months, 'income')),
      Math.round(sumKey(year5Months, 'income')),
      Math.round(sumKey(result.months, 'income')),
    ],
    [
      'Visit costs',
      Math.round(sumKey(preLaunchMonths, 'visitCosts')),
      Math.round(sumKey(year1Months, 'visitCosts')),
      Math.round(sumKey(year2Months, 'visitCosts')),
      Math.round(sumKey(year3Months, 'visitCosts')),
      Math.round(sumKey(year4Months, 'visitCosts')),
      Math.round(sumKey(year5Months, 'visitCosts')),
      Math.round(sumKey(result.months, 'visitCosts')),
    ],
    [
      'Marketing and nurse onboarding',
      Math.round(sumKey(preLaunchMonths, 'marketing')),
      Math.round(sumKey(year1Months, 'marketing')),
      Math.round(sumKey(year2Months, 'marketing')),
      Math.round(sumKey(year3Months, 'marketing')),
      Math.round(sumKey(year4Months, 'marketing')),
      Math.round(sumKey(year5Months, 'marketing')),
      Math.round(sumKey(result.months, 'marketing')),
    ],
    [
      'Full-time provider salaries',
      Math.round(sumKey(preLaunchMonths, 'ftPayroll')),
      Math.round(sumKey(year1Months, 'ftPayroll')),
      Math.round(sumKey(year2Months, 'ftPayroll')),
      Math.round(sumKey(year3Months, 'ftPayroll')),
      Math.round(sumKey(year4Months, 'ftPayroll')),
      Math.round(sumKey(year5Months, 'ftPayroll')),
      Math.round(sumKey(result.months, 'ftPayroll')),
    ],
    [
      'Core team and extra staff',
      Math.round(sumKey(preLaunchMonths, 'team')),
      Math.round(sumKey(year1Months, 'team')),
      Math.round(sumKey(year2Months, 'team')),
      Math.round(sumKey(year3Months, 'team')),
      Math.round(sumKey(year4Months, 'team')),
      Math.round(sumKey(year5Months, 'team')),
      Math.round(sumKey(result.months, 'team')),
    ],
    [
      'Office',
      Math.round(sumKey(preLaunchMonths, 'office')),
      Math.round(sumKey(year1Months, 'office')),
      Math.round(sumKey(year2Months, 'office')),
      Math.round(sumKey(year3Months, 'office')),
      Math.round(sumKey(year4Months, 'office')),
      Math.round(sumKey(year5Months, 'office')),
      Math.round(sumKey(result.months, 'office')),
    ],
    [
      'Hosting and software',
      Math.round(sumKey(preLaunchMonths, 'hosting')),
      Math.round(sumKey(year1Months, 'hosting')),
      Math.round(sumKey(year2Months, 'hosting')),
      Math.round(sumKey(year3Months, 'hosting')),
      Math.round(sumKey(year4Months, 'hosting')),
      Math.round(sumKey(year5Months, 'hosting')),
      Math.round(sumKey(result.months, 'hosting')),
    ],
    [
      'Insurance, accounting and yearly pentest',
      Math.round(sumKey(preLaunchMonths, 'other')),
      Math.round(sumKey(year1Months, 'other')),
      Math.round(sumKey(year2Months, 'other')),
      Math.round(sumKey(year3Months, 'other')),
      Math.round(sumKey(year4Months, 'other')),
      Math.round(sumKey(year5Months, 'other')),
      Math.round(sumKey(result.months, 'other')),
    ],
    [
      'One-off launch and office costs',
      Math.round(sumKey(preLaunchMonths, 'oneOff')),
      Math.round(sumKey(year1Months, 'oneOff')),
      Math.round(sumKey(year2Months, 'oneOff')),
      Math.round(sumKey(year3Months, 'oneOff')),
      Math.round(sumKey(year4Months, 'oneOff')),
      Math.round(sumKey(year5Months, 'oneOff')),
      Math.round(sumKey(result.months, 'oneOff')),
    ],
    [
      'Result before tax',
      Math.round(sumKey(preLaunchMonths, 'net')),
      Math.round(sumKey(year1Months, 'net')),
      Math.round(sumKey(year2Months, 'net')),
      Math.round(sumKey(year3Months, 'net')),
      Math.round(sumKey(year4Months, 'net')),
      Math.round(sumKey(year5Months, 'net')),
      Math.round(sumKey(result.months, 'net')),
    ],
  ];

  const wsFiveYear = XLSX.utils.aoa_to_sheet(fiveYearAoa);

  // -------------------------------------------------------------
  // Sheet 5: Milestones & Provider Capacity
  // -------------------------------------------------------------
  const milestoneMonths = [3, 6, 12, 24, 36, 60];
  const capAoa: (string | number)[][] = [
    ['OPERATING MILESTONES TABLE'],
    ['Month', 'New Patients', 'Visits', 'Extra Staff (Hires)', 'Hosting (RM)', 'Monthly Net (RM)', 'Cumulative Cash (RM)'],
  ];

  milestoneMonths.forEach((mNum) => {
    const row = result.months.find((m) => m.m === mNum);
    if (row) {
      capAoa.push([
        `Month ${row.m}`,
        Math.round(row.newPatients),
        Math.round(row.visits),
        row.hires,
        Math.round(row.hosting),
        Math.round(row.net),
        Math.round(row.cumulative),
      ]);
    }
  });

  capAoa.push([]);
  capAoa.push(['IS THERE ENOUGH WORK FOR EACH KIND OF PROVIDER?']);
  capAoa.push([
    'Month',
    'Full-timers (FT)',
    'FT Booked (%)',
    'FT Monthly Earnings (RM)',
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
      capAoa.push([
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
    }
  });

  const wsCap = XLSX.utils.aoa_to_sheet(capAoa);

  // Append sheets
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
  XLSX.utils.book_append_sheet(wb, wsAssumptions, 'Assumptions');
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly figures');
  XLSX.utils.book_append_sheet(wb, wsFiveYear, 'Five-year result');
  XLSX.utils.book_append_sheet(wb, wsCap, 'Milestones & Capacity');

  const cleanScenarioName = scenarioName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `UNICSMED_Simulator_${cleanScenarioName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}
