import type { Inputs } from '../engine.ts';
import type { AssumptionsMetadataMap, InputCategory, ScenarioPreset } from '../types.ts';

type Key = keyof Inputs;
// key, label, unit, base, lowest, highest, step, help, note
type Row = [Key, string, string, number, number, number, number, string, string];
// key, label, base, options, help, note
type Choice = [Key, string, boolean, { value: boolean; label: string }[], string, string];

// Every input in the simulator. Its base value, limits and wording are set here and nowhere else
const GROUPS: { id: string; title: string; rows: Row[]; choices?: Choice[] }[] = [
  {
    id: 'prices', title: 'Prices and admin charge',
    rows: [
      ['basicFee', 'Basic Dressing fee', 'RM', 160, 60, 400, 5, 'Market check: from RM150 to RM160', 'Market check: local Klang Valley nursing from RM150 to RM160'],
      ['advancedFee', 'Advanced Wound Care fee', 'RM', 220, 80, 500, 5, 'Assumed; spec leaves it to be set', 'Assumed tier premium for specialized dressing changes'],
      ['specialistFee', 'Specialist (NPWT) fee', 'RM', 320, 100, 800, 10, 'Assumed; confirm with clinical lead', 'Assumed NPWT specialist fee; subject to clinical lead review'],
      ['assessmentFee', 'First Assessment fee', 'RM', 200, 0, 500, 5, 'Assumed; required for every new patient', 'Required comprehensive initial patient assessment'],
      ['bookingFee', 'Booking fee, paid when booking', 'RM', 50, 0, 300, 5, 'Spec: RM50; the admin charge is a share of this', 'Spec: RM50; the admin charge is a share of this'],
      ['subscription', 'Monthly subscription per nurse or doctor', 'RM', 50, 0, 500, 5, 'Paid every month by each active nurse and doctor', 'Paid every month by each active nurse and doctor'],
      ['basicSharePct', 'Follow-ups at Basic tier', '%', 50, 0, 100, 1, 'Share of recurring follow-up visits', 'Projected distribution based on typical chronic wound profiles'],
      ['advancedSharePct', 'Follow-ups at Advanced tier', '%', 40, 0, 100, 1, 'The rest are Specialist', 'Projected distribution based on diabetic ulcer severity'],
      ['adminChargePct', 'Admin charge, share of booking fee', '%', 50, 0, 100, 1, 'On a RM20 booking fee, 50% means RM10 each for UNICSMED and the nurse', 'Share of the booking fee kept by UNICSMED; to be decided'],
      ['minNursePay', 'Lowest pay per visit nurses accept', 'RM', 110, 40, 300, 5, 'Assumed; ask 10 providers before launch', 'Estimated floor pay acceptable to freelance staff nurses'],
    ],
    choices: [
      ['bookingFeeOnTop', 'How the booking fee is charged', false, [{ value: false, label: 'Credited against the bill' }, { value: true, label: 'Added on top of the visit fee' }], 'Whether booking fee is credited against treatment or charged on top', 'Booking fee credited vs charged on top policy'],
    ],
  },
  {
    id: 'patient_marketing', title: 'Patient marketing',
    rows: [
      ['patientCost', 'Cost per conversion, one new patient', 'RM', 120, 5, 2000, 5, 'Assumed; new patients = budget divided by this, rounded up', 'Patient advertising spend divided by new paying patients'],
      ['patientBudgetY1', 'Marketing budget per month, year 1', 'RM', 3000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget covering Years 1 to 5'],
      ['patientBudgetY2', 'Marketing budget per month, year 2', 'RM', 7000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 2'],
      ['patientBudgetY3', 'Marketing budget per month, year 3', 'RM', 15000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 3'],
      ['patientBudgetY4', 'Marketing budget per month, year 4', 'RM', 20000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 4'],
      ['patientBudgetY5', 'Marketing budget per month, year 5', 'RM', 20000, 0, 200000, 500, 'Assumed', 'Monthly patient marketing budget Year 5'],
      ['freePatients', 'Unpaid new patients in month 1', '', 0, 0, 200, 1, 'Optional; on top of those won by marketing', 'Unpaid new patients in month 1 from clinics and word of mouth'],
      ['freeGrowthPct', 'Monthly growth in unpaid patients', '%', 0, 0, 30, 0.5, 'Assumed', 'Monthly compound growth in unpaid patient referrals'],
    ],
  },
  {
    id: 'visits', title: 'Visits',
    rows: [
      ['visitsPerPatient', 'Visits per patient', '', 12, 1, 60, 1, 'Assumed; includes the First Assessment', 'Average dressing change cycle (12 visits per healing cohort)'],
      ['visitsPerMonth', 'Visits per patient per month', '', 10, 1, 30, 1, 'Spec: a dressing change every 2 to 3 days', 'Clinical cadence: dressing change every 2 to 3 days'],
      ['officeHoursPct', 'Visits wanted in office hours', '%', 60, 0, 100, 5, 'Assumed; only full-timers can take these', 'Visits requested during 9am-5pm office hours'],
      ['lateCancelPct', 'Late cancellations and no-shows', '%', 4, 0, 30, 1, 'The booking fee is forfeited, half to UNICSMED', 'Estimated no-show rate with forfeited booking fee'],
    ],
  },
  {
    id: 'recruiting_nurses', title: 'Recruiting nurses directly',
    rows: [
      ['nurseCost', 'Cost per conversion, one new nurse', 'RM', 200, 5, 5000, 10, 'Assumed; new nurses = budget divided by this, rounded up', 'Cost per conversion, one new nurse via job boards and ads'],
      ['nurseBudgetEarly', 'Recruitment budget per month, years 1 and 2', 'RM', 200, 0, 50000, 50, 'Assumed; RM200 finds one nurse a month', 'Nurse recruitment budget per month, Years 1 and 2'],
      ['nurseBudgetLater', 'Recruitment budget per month, years 3 to 5', 'RM', 400, 0, 50000, 50, 'Assumed', 'Nurse recruitment budget per month, Years 3 to 5'],
      ['ftSharePct', 'New nurses who work full-time', '%', 25, 0, 100, 5, 'Assumed; includes those from partners', 'Share of new providers working full-time'],
      ['doctorCost', 'Cost per conversion, one new doctor', 'RM', 400, 0, 10000, 50, 'Assumed', 'Cost per conversion for registered doctor onboarding'],
      ['onboardingCost', 'Cost to onboard any provider', 'RM', 150, 0, 1000, 10, 'Selfie and ID check, review time', 'Credential verification, background check and screening'],
    ],
  },
  {
    id: 'partner_programme', title: 'Partner programme for recruiting nurses',
    rows: [
      ['partnersStart', 'Partners at launch', '', 3, 0, 200, 1, 'Assumed', 'Recruitment affiliate partners signed at launch'],
      ['partnersJoining', 'Partners joining per month', '', 0.5, 0, 20, 0.1, '0.5 means one every two months', 'Net new recruitment affiliate partners per month'],
      ['partnersLeavingPct', 'Partners leaving per month', '%', 3, 0, 30, 0.5, 'Assumed', 'Monthly partner churn rate'],
      ['nursesPerPartner', 'Nurses each partner brings per month', '', 0.2, 0, 5, 0.05, '0.2 means one every five months', 'Nurses each partner recruits per month'],
      ['partnerDoctorPct', 'Doctors among the people partners bring', '%', 5, 0, 100, 1, 'Assumed; the rest are nurses', 'Share of the people partners bring who are doctors'],
      ['tier1Pay', 'Tier 1, pays a month', 'RM', 5, 0, 1000, 1, 'Assumed; fixed amount out of the subscription', 'Fixed RM a month by tier, Tiers 1 to 3'],
      ['tier2Pay', 'Tier 2, pays a month', 'RM', 10, 0, 1000, 1, 'Assumed; fixed amount out of the subscription', 'Fixed RM a month at Tier 2'],
      ['tier3Pay', 'Tier 3, pays a month', 'RM', 15, 0, 1000, 1, 'Assumed; fixed amount out of the subscription', 'Fixed RM a month at Tier 3'],
      ['tier1From', 'Tier 1 starts at', '', 5, 1, 1000, 1, 'Active paying subscribers the partner referred', 'Active subscribers a partner needs for Tier 1'],
      ['tier2From', 'Tier 2 starts at', '', 21, 1, 1000, 1, 'Active paying subscribers the partner referred', 'Active subscribers a partner needs for Tier 2'],
      ['tier3From', 'Tier 3 starts at', '', 51, 1, 1000, 1, 'Active paying subscribers the partner referred', 'Active subscribers a partner needs for Tier 3'],
    ],
    choices: [
      ['affiliates', 'Partner programme', true, [{ value: false, label: 'Off' }, { value: true, label: 'On' }], 'Enable or disable the affiliate partner recruitment channel', 'Partner recruitment affiliate programme toggle'],
      ['commissionPerSubscriber', 'Commission is paid as', true, [{ value: true, label: 'Per active subscriber' }, { value: false, label: 'One sum for the tier' }], 'Either way it is a fixed RM amount a month', 'Fixed amount per subscriber, or one fixed sum per tier'],
    ],
  },
  {
    id: 'ft_providers', title: 'Full-time nurses, freelance',
    rows: [
      ['ftStart', 'At launch', '', 4, 0, 200, 1, 'Assumed', 'Full-time providers recruited at launch'],
      ['ftLeavingPct', 'Leaving per month', '%', 3, 0, 20, 0.5, 'Assumed', 'Monthly attrition rate of full-time providers'],
      ['ftPerDay', 'Patients a day per full-time nurse', '', 4, 0.5, 12, 0.5, 'Assumed; published home nursing figures run from about 4 to 7', 'Patients a full-timer can see in a day'],
      ['ftDays', 'Days a month per full-time nurse', '', 22, 1, 31, 1, 'Assumed', 'Days a month a full-timer works'],
      ['ftIncome', 'Income each needs a month', 'RM', 4000, 1700, 12000, 100, 'Assumed; they have no other salary', 'Monthly earnings a full-time freelance nurse needs'],
    ],
  },
  {
    id: 'pt_nurses', title: 'Part-time nurses, after work hours',
    rows: [
      ['ptStart', 'At launch', '', 10, 0, 200, 1, 'Assumed', 'Part-time nurses available after hours at launch'],
      ['ptLeavingPct', 'Leaving per month', '%', 3, 0, 20, 0.5, 'Assumed', 'Monthly turnover of freelance nurses'],
      ['ptPerDay', 'Patients a day per part-time nurse', '', 2, 0.5, 12, 0.5, 'Assumed; evenings and weekends', 'Patients a part-time nurse can see on a working evening'],
      ['ptDays', 'Days a month per part-time nurse', '', 8, 1, 31, 1, 'Assumed', 'Days a month a part-time nurse works'],
    ],
  },
  {
    id: 'pt_doctors', title: 'Part-time doctors, after work hours',
    rows: [
      ['docStart', 'At launch', '', 2, 0, 100, 1, 'Assumed', 'Part-time registered doctors available at launch'],
      ['docJoining', 'Joining per month', '', 0.5, 0, 20, 0.5, '0.5 means one every two months', 'Net new doctors joining per month'],
      ['docLeavingPct', 'Leaving per month', '%', 3, 0, 20, 0.5, 'Assumed', 'Monthly turnover of freelance doctors'],
      ['docPerDay', 'Patients a day per doctor', '', 2, 0.5, 12, 0.5, 'Assumed; evenings and weekends', 'Patients a doctor can see on a working evening'],
      ['docDays', 'Days a month per doctor', '', 5, 1, 31, 1, 'Assumed', 'Days a month a doctor works'],
      ['doctorSharePct', 'Visits that need a doctor', '%', 5, 0, 50, 1, 'Assumed; confirm with clinical lead', 'Share of visits needing doctor debridement or surgical review'],
      ['doctorFee', 'Doctor visit fee', 'RM', 400, 100, 1200, 10, 'Market check: RM150 to RM450 plus a house call fee', 'Market check: RM150 to RM450 plus house call fee'],
      ['doctorChargePct', 'Doctor admin charge, share of booking fee', '%', 50, 0, 100, 1, 'Same rule as for nurses', 'Share of the booking fee on doctor visits kept by UNICSMED'],
      ['minDoctorPay', 'Lowest pay per visit doctors accept', 'RM', 250, 50, 800, 10, 'Assumed', 'Floor pay acceptable to freelance medical officers'],
    ],
  },
  {
    id: 'team_pay', title: 'Core team pay per month',
    rows: [
      ['teamY1', 'Year 1', 'RM', 5000, 0, 150000, 500, 'Bootstrap; total for everyone, before EPF', 'Bootstrap core founder pay in Year 1'],
      ['teamY2', 'Year 2', 'RM', 8000, 0, 150000, 500, 'Bootstrap', 'Bootstrap core team pay in Year 2'],
      ['teamY3', 'Year 3', 'RM', 15000, 0, 150000, 500, 'Assumed', 'Standard core team pay in Year 3'],
      ['teamY4', 'Year 4', 'RM', 20000, 0, 150000, 500, 'Assumed', 'Scaled core team pay in Year 4'],
      ['teamY5', 'Year 5', 'RM', 25000, 0, 150000, 500, 'Assumed', 'Mature core team pay in Year 5'],
      ['employerPct', 'EPF, SOCSO and EIS on top', '%', 15, 0, 30, 0.5, '13% + 1.75% + 0.2% for pay up to RM5,000', 'Statutory employer contributions: EPF 13%, SOCSO 1.75%, EIS 0.2%'],
    ],
  },
  {
    id: 'extra_staff', title: 'Extra staff as traction grows',
    rows: [
      ['visitsPerHire', 'Add one person for every', '', 500, 50, 5000, 50, 'Visits a month', 'Operational visits required to justify 1 additional employee'],
      ['hirePay', 'Pay per person per month', 'RM', 3500, 1700, 15000, 100, 'Assumed; before EPF', 'Base monthly salary for operational support hires'],
      ['firstHireMonth', 'Earliest month to hire', '', 25, 1, 61, 1, '25 is the start of year 3; 61 means never', 'Earliest month to hire non-founder staff (Month 25)'],
    ],
  },
  {
    id: 'office_running', title: 'Office and other running costs',
    rows: [
      ['officeStartMonth', 'Office starts in month', '', 25, 1, 61, 1, '25 is the start of year 3; 61 means never', 'Month physical office opens (Month 25 / Year 3)'],
      ['officeRent', 'Office rent and utilities per month', 'RM', 3500, 0, 40000, 100, 'Assumed', 'Monthly office rent and utilities starting in Year 3'],
      ['officeSetup', 'Deposit and setup, one-off', 'RM', 15000, 0, 300000, 1000, 'Assumed; paid when the office starts', 'One-off office rental deposit, renovation, and furniture'],
      ['otherRunning', 'Insurance, accounting, phones per month', 'RM', 2000, 0, 40000, 100, 'Assumed; needed from day one', 'Accounting, telecom, secretarial, and operational running costs'],
      ['penTest', 'Penetration test per year', 'RM', 35000, 0, 150000, 1000, 'Spec requires one yearly; get quotes', 'Annual third-party penetration testing budget'],
    ],
  },
  {
    id: 'hosting', title: 'Hosting',
    rows: [
      ['otherSoftwareUsd', 'Email, monitoring and backups per month', 'USD', 50, 0, 2000, 5, 'Assumed', 'Email, DNS, monitoring, logging and backup tools'],
      ['mbPerVisit', 'Wound photos stored per visit', 'MB', 10, 0, 200, 1, 'Assumed', 'Average photo storage generated per clinical visit'],
      ['usdRate', 'Ringgit per US dollar', 'RM', 4.16, 3, 6, 0.01, 'Rate on 29 Dec 2026', 'MYR per USD foreign exchange rate'],
    ],
    choices: [
      ['useCloudflare', 'Hosting company', false, [{ value: false, label: 'Render' }, { value: true, label: 'Cloudflare' }], 'Render container hosting vs Cloudflare Workers & R2', 'Render container hosting vs Cloudflare Workers published rates'],
    ],
  },
  {
    id: 'products', title: 'Dressings and products',
    rows: [
      ['consumables', 'Consumables billed per visit', 'RM', 40, 0, 300, 5, 'Assumed', 'Average dressing material bill per visit'],
      ['boughtViaUnicsmedPct', 'Bought through UNICSMED', '%', 70, 0, 100, 5, 'Assumed', 'Share of nurses purchasing supplies through UNICSMED store'],
      ['productMarginPct', 'Margin over dealer price', '%', 25, 0, 60, 1, 'Share of the price to providers', 'Wholesale-to-retail margin on dressings'],
      ['shippingPct', 'Shipping and handling', '%', 8, 0, 30, 1, 'Share of the price to providers', 'Courier delivery and handling fee'],
    ],
  },
  {
    id: 'visit_costs', title: 'Cost of each visit',
    rows: [
      ['gatewayPct', 'Payment fee, percentage', '%', 1.5, 0, 5, 0.1, 'Market check: wallets 1.5%', 'Market check: payment gateway schedule (wallets 1.5%)'],
      ['gatewayFlat', 'Payment fee, flat, per payment', 'RM', 1, 0, 3, 0.05, 'One payment per booking', 'Standard payment processing per-transaction charge'],
      ['messaging', 'WhatsApp, codes and maps', 'RM', 1.5, 0, 10, 0.5, 'Assumed', 'Transactional WhatsApp and SMS provider rates'],
      ['insurance', 'Insurance and incident reserve', 'RM', 3, 0, 30, 0.5, 'Assumed; get a broker quote', 'Malpractice indemnity and incident reserve estimate'],
      ['refundPct', 'Booking fees refunded', '%', 1.5, 0, 10, 0.5, 'Share of booking fees', 'Share of booking fees refunded to patients'],
    ],
  },
  {
    id: 'launch_funding', title: 'Launch and funding',
    rows: [
      ['build', 'Build and integration, one-off', 'RM', 180000, 0, 1500000, 5000, 'Assumed; lower it if you build in AI Studio yourself', 'Software platform build and integration investment'],
      ['legal', 'Legal and licensing, one-off', 'RM', 50000, 0, 500000, 5000, 'Assumed', 'Act 586, MDA, and freelance contract counsel retainer'],
      ['preLaunchMonths', 'Months before first visit', '', 4, 0, 24, 1, 'Half of year 1 running costs are paid in this time', 'Setup and regulatory preparation lead time'],
      ['funding', 'Money UNICSMED can commit', 'RM', 800000, 0, 5000000, 10000, 'Your decision', 'Capital allocation decision from UNICSMED board'],
      ['requiredReturnPct', 'Return UNICSMED requires per year', '%', 15, 0, 40, 1, 'Used to discount later cash', 'Corporate target rate of return (15% per annum)'],
    ],
  },
];

// Any amount can be typed here. Their sliders stretch to fit
export const NO_UPPER_LIMIT: (keyof Inputs)[] = ['patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'patientBudgetY4', 'patientBudgetY5', 'freePatients'];

export const INPUT_CATEGORIES: InputCategory[] = GROUPS.map(({ id, title, rows, choices = [] }) => ({
  id,
  title,
  description: '',
  fields: rows.map(([key, label, unit, base, min, max, step, helpText]) => ({ key, label, groupTitle: title, unit, base, min, max, step, helpText })),
  choices: choices.map(([key, label, base, options, helpText]) => ({ key, label, groupTitle: title, options, base, helpText })),
}));

export const BASE_INPUTS = {
  ...Object.fromEntries(GROUPS.flatMap((g) => [...g.rows.map((r) => [r[0], r[3]]), ...(g.choices ?? []).map((c) => [c[0], c[2]])])),
  feeScale: 1, // hidden; used only by the risk simulation
} as Inputs;

export const DEFAULT_ASSUMPTIONS_METADATA = Object.fromEntries(
  GROUPS.flatMap((g) => [...g.rows.map((r) => [r[0], r[8]]), ...(g.choices ?? []).map((c) => [c[0], c[5]])]).map(([key, note]) => [key, { source: 'Estimate', note }]),
) as AssumptionsMetadataMap;

export const PRESET_SCENARIOS: ScenarioPreset[] = [
  { id: 'base', name: 'Base case', description: 'Bootstrap team in years 1 and 2, with the partner programme from launch.', inputs: BASE_INPUTS },
  {
    id: 'cautious',
    name: 'Cautious',
    description: 'Lower admin charge, costlier patients, fewer visits and a later, dearer launch.',
    inputs: {
      ...BASE_INPUTS, adminChargePct: 40, doctorChargePct: 40, patientCost: 200, visitsPerPatient: 8, nursesPerPartner: 0.1,
      ftPerDay: 3, ptDays: 6, build: 250000, preLaunchMonths: 6,
    },
  },
  {
    id: 'ambitious',
    name: 'Ambitious',
    description: 'Higher admin charge, cheaper and larger patient marketing, more visits and more active partners.',
    inputs: {
      ...BASE_INPUTS, adminChargePct: 75, doctorChargePct: 75, patientCost: 90, patientBudgetY1: 4500, patientBudgetY2: 10500, patientBudgetY3: 22500,
      patientBudgetY4: 30000, patientBudgetY5: 30000, visitsPerPatient: 14, partnersJoining: 1, nursesPerPartner: 0.4,
    },
  },
];
