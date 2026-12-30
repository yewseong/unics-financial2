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

  // Calculate estimates count
  let estimateCount = 0;
  let quoteCount = 0;
  let pilotCount = 0;
  Object.values(metadata).forEach((m) => {
    if (m.source === 'Estimate') estimateCount++;
    else if (m.source === 'Quote received') quoteCount++;
    else if (m.source === 'Pilot result') pilotCount++;
  });

  const allTestsPassed =
    result.unit.contribution > 0 &&
    (result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0) &&
    result.breakEvenMonth !== null &&
    result.breakEvenMonth <= 24 &&
    result.fundingNeeded <= inputs.funding &&
    result.npv >= 0 &&
    result.unit.nurseKeeps >= inputs.minNursePay;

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
      ? 'Meets all 6 financial viability tests.'
      : 'Positive return, but requires adjustments to operational hurdles.'],
    [],
    ['CORE METRICS', 'VALUE', 'BENCHMARK / CONTEXT'],
    ['Kept per Visit (Contribution)', Math.round(result.unit.contribution * 100) / 100, `Patient pays RM${Math.round(result.unit.patientPays)}`],
    ['Visits / Month to Break Even', result.breakEvenVisits !== null ? Math.round(result.breakEvenVisits) : 'Never', 'Operating breakeven volume'],
    ['Monthly Break-Even Month', result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never', 'Target: ≤ Month 24'],
    ['Capital Payback Month', result.paybackMonth !== null ? `Month ${result.paybackMonth}` : 'Never', 'Cumulative cash recovery'],
    ['Deepest Funding Needed', Math.round(result.fundingNeeded), 'Maximum cumulative deficit'],
    ['Committed Funding', inputs.funding, 'Capital allocated by UNICSMED'],
    ['Funding Variance', Math.round(inputs.funding - result.fundingNeeded), inputs.funding >= result.fundingNeeded ? 'Surplus (Covered)' : 'Deficit'],
    ['5-Year Net Cash', Math.round(result.fiveYearCash), 'Cumulative cash at Month 60'],
    ['Discounted 5-Year Return', Math.round(result.npv), `Discounted at ${inputs.requiredReturnPct}% hurdle rate`],
    ['5-Year Payback Probability', riskData ? riskData.positiveChanceText : 'N/A', 'Based on 2,000 Monte Carlo runs'],
    [],
    ['ASSUMPTIONS RIGOR', 'COUNT', 'SHARE'],
    ['Still Estimates', estimateCount, `${Math.round((estimateCount / Object.keys(metadata).length) * 100)}%`],
    ['Quotes Received', quoteCount, `${Math.round((quoteCount / Object.keys(metadata).length) * 100)}%`],
    ['Pilot Results', pilotCount, `${Math.round((pilotCount / Object.keys(metadata).length) * 100)}%`],
    [],
    ['VIABILITY TESTS SCORECARD', 'STATUS', 'ACTUAL RESULT', 'TARGET RULE'],
    ['1. Each visit makes money', result.unit.contribution > 0 ? 'PASS' : 'FAIL', `RM${result.unit.contribution.toFixed(2)}/visit`, 'Contribution > RM0'],
    ['2. Patient value ≥ 3× marketing', (result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0) ? 'PASS' : 'FAIL', `RM${result.patientValue.toFixed(2)} vs RM${(3 * inputs.marketingPerPatient).toFixed(2)}`, 'Value ≥ 3× marketing cost'],
    ['3. Monthly break-even ≤ 24 mos', (result.breakEvenMonth !== null && result.breakEvenMonth <= 24) ? 'PASS' : 'FAIL', result.breakEvenMonth !== null ? `Month ${result.breakEvenMonth}` : 'Never', 'Break-even ≤ Month 24'],
    ['4. Committed funding covers deepest point', result.fundingNeeded <= inputs.funding ? 'PASS' : 'FAIL', `RM${Math.round(result.fundingNeeded).toLocaleString()} vs RM${inputs.funding.toLocaleString()}`, 'Funding ≥ Deepest deficit'],
    ['5. Beats required annual return', result.npv >= 0 ? 'PASS' : 'FAIL', `RM${Math.round(result.npv).toLocaleString()}`, 'Discounted return ≥ RM0'],
    ['6. Nurses earn enough to stay', result.unit.nurseKeeps >= inputs.minNursePay ? 'PASS' : 'FAIL', `RM${result.unit.nurseKeeps.toFixed(2)} vs RM${inputs.minNursePay.toFixed(2)}`, 'Nurse keeps ≥ minimum pay'],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);

  // -------------------------------------------------------------
  // Sheet 2: Assumptions
  // -------------------------------------------------------------
  const assumptionsAoa: (string | number)[][] = [
    ['Category', 'Parameter Name', 'Internal Key', 'Current Value', 'Unit', 'Base Value', 'Source Status', 'Rationale / Notes'],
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
  });

  // Options
  assumptionsAoa.push([
    'Prices and admin charge',
    'RM50 booking fee treatment',
    'bookingFeeOnTop',
    inputs.bookingFeeOnTop ? 'Charged on top' : 'Credited against bill',
    'option',
    'Credited against bill',
    metadata.bookingFeeOnTop?.source || 'Estimate',
    metadata.bookingFeeOnTop?.note || 'Upfront booking deposit policy',
  ]);
  assumptionsAoa.push([
    'Prices and admin charge',
    'Admin charge on consumables',
    'chargeOnConsumables',
    inputs.chargeOnConsumables ? 'Yes' : 'No',
    'option',
    'No',
    metadata.chargeOnConsumables?.source || 'Estimate',
    metadata.chargeOnConsumables?.note || 'Commission applied to physical dressings',
  ]);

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
      'Active Nurses',
      'Utilisation (%)',
      'Lost Visits',
      'Patient Billings (RM)',
      'UNICSMED Income (RM)',
      'Direct Visit Costs (RM)',
      'Marketing & Onboarding (RM)',
      'Fixed Overhead (RM)',
      'Monthly Net (RM)',
      'Cumulative Cash (RM)',
    ],
  ];

  result.months.forEach((m) => {
    const isPreLaunch = m.m <= 0;
    const lostVisits = Math.max(0, m.demand - m.visits);
    monthlyAoa.push([
      isPreLaunch ? `Pre-Launch M${m.m}` : `Month ${m.m}`,
      isPreLaunch ? 'Pre-Launch Setup' : 'Operations',
      Math.round(m.newPatients),
      Math.round(m.demand),
      Math.round(m.visits),
      Math.round(m.nurses),
      Math.round(m.utilisation * 100),
      Math.round(lostVisits),
      Math.round(m.billings),
      Math.round(m.income),
      Math.round(m.visitCosts),
      Math.round(m.marketing),
      Math.round(m.fixed),
      Math.round(m.net),
      Math.round(m.cumulative),
    ]);
  });

  const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyAoa);

  // -------------------------------------------------------------
  // Sheet 4: Five-year result
  // -------------------------------------------------------------
  const preLaunchMonths = result.months.filter((m) => m.m <= 0);
  const year1Months = result.months.filter((m) => m.m >= 1 && m.m <= 12);
  const year2Months = result.months.filter((m) => m.m >= 13 && m.m <= 24);
  const year3Months = result.months.filter((m) => m.m >= 25 && m.m <= 36);
  const year4Months = result.months.filter((m) => m.m >= 37 && m.m <= 48);
  const year5Months = result.months.filter((m) => m.m >= 49 && m.m <= 60);

  const sumKey = (list: typeof result.months, key: keyof typeof result.months[0]) =>
    list.reduce((acc, row) => acc + (row[key] as number), 0);

  const preLaunchOneOff = preLaunchMonths.length > 0 ? 0 : result.oneOff;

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
      'Marketing & nurse onboarding',
      Math.round(sumKey(preLaunchMonths, 'marketing')),
      Math.round(sumKey(year1Months, 'marketing')),
      Math.round(sumKey(year2Months, 'marketing')),
      Math.round(sumKey(year3Months, 'marketing')),
      Math.round(sumKey(year4Months, 'marketing')),
      Math.round(sumKey(year5Months, 'marketing')),
      Math.round(sumKey(result.months, 'marketing')),
    ],
    [
      'Fixed & one-off costs',
      Math.round(sumKey(preLaunchMonths, 'fixed') + preLaunchOneOff),
      Math.round(sumKey(year1Months, 'fixed')),
      Math.round(sumKey(year2Months, 'fixed')),
      Math.round(sumKey(year3Months, 'fixed')),
      Math.round(sumKey(year4Months, 'fixed')),
      Math.round(sumKey(year5Months, 'fixed')),
      Math.round(sumKey(result.months, 'fixed') + preLaunchOneOff),
    ],
    [
      'Result before tax',
      Math.round(sumKey(preLaunchMonths, 'net') - preLaunchOneOff),
      Math.round(sumKey(year1Months, 'net')),
      Math.round(sumKey(year2Months, 'net')),
      Math.round(sumKey(year3Months, 'net')),
      Math.round(sumKey(year4Months, 'net')),
      Math.round(sumKey(year5Months, 'net')),
      Math.round(sumKey(result.months, 'net') - preLaunchOneOff),
    ],
  ];

  const wsFiveYear = XLSX.utils.aoa_to_sheet(fiveYearAoa);

  // Append sheets
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
  XLSX.utils.book_append_sheet(wb, wsAssumptions, 'Assumptions');
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly figures');
  XLSX.utils.book_append_sheet(wb, wsFiveYear, 'Five-year result');

  // Trigger browser download
  const cleanScenarioName = scenarioName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `UNICSMED_Simulator_${cleanScenarioName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}
