# UNICSMED viability simulator: new page layout

This continues the UNICSMED viability simulator already built in this project. It changes the layout, not the calculations. Do not change `src/engine.ts`, the 90 inputs, their limits or the three scenarios. Do not copy this file into `public`.

## Goal

UNICSMED's directors must see, within a minute, which revenue and profit drivers decide whether the business makes a lasting profit before its money runs out. The current single long page has too many words. Split it into seven short pages, each with its own variables on the left and a comparison of base against scenario.

## 1. Layout on every page

- **Top bar**, navy: the name "UNICSMED profit simulator", then "Compare base with" and the buttons Cautious, Same as base, Ambitious and Undo. Show "Your own" as selected when the inputs match no preset. Saved scenarios and downloads sit in a "More" menu.
- **Page tabs** under it: Profit drivers, Price, Patients, Nurses, Costs, Cash, Verdict. Give each page its own address (for example `#patients`) so the back button and links work.
- **Left panel**, 300px, pale blue, sticky, with its own scroll. It shows only the variables for the open page. The most important are visible; the rest are under "More settings (n)".
- **Main area**: one headline that states the finding, a row of three or four key figures, then one to three charts. End with a "Next" button to the following page.
- **Below 860px**: the left panel becomes a closed bar at the top with a "Change" link. No page may scroll sideways at 360px.
- **Base** always means the saved base case. **Scenario** means the current inputs. Every figure and chart shows both: base in #3F72AF, scenario in #112D4E, always base first. Use #B3341F only for bad results. Negative bars are striped as well.
- Dark mode, undo, saved inputs and the migration of older saved inputs must keep working. A first-time visitor starts on Profit drivers with Cautious selected.

## 2. Fewer words

- At most about 230 words on Profit drivers and 150 on every other page, not counting the left panel.
- No introductions, subtitles or explanations under headings. The headline and figures must be enough.
- Each variable shows its label, number box, slider and "Base: x". Mark changed variables with a bar on the left. Put its source (Estimate, Quote, Pilot) and note behind a small "i" button.
- Do not show a verdict, viability test or pass count anywhere except the Verdict page and the PDF report. Remove the sticky verdict bar.

## 3. Page 1: Profit drivers

- **Headline** from the result, for example "Cautious case: the money runs out in month 32, with no lasting profit". Other cases: "lasting profit from month X, within the money available"; "the money runs out in month X, before profit arrives in month Y"; "the money lasts, but there is no lasting profit".
- **Key figures**, each with its base value: Money lasts (month, or "All 5 years"), Lasting monthly profit (`breakEvenMonth`, or "Never"), Funding needed, Cash after 5 years.
- **Two cards side by side: Revenue drivers and Cost drivers.** Each driver shows its name, two bars (base and scenario) with values, and on the right its effect on five-year cash, such as "RM900k less" in red or "RM394k more" in blue.
  - If moving that driver alone changes the month of lasting profit, add "Lasting profit: month 50" or "Lasting profit: never".
  - If a driver has not changed, show in grey "Not changed. 10% worse costs RM441k".
  - If the effect is under RM500, show "Little effect on its own".
- **One note under the cards:** "Amounts show the change in five-year cash if only that driver moved from base. Together, drivers can add up to more or less." Then add the effect of any other changed settings.
- **Left panel:** Visits per patient; Visit fees, % of base (all four visit fees and the doctor fee together); Admin charge; Unpaid new patients, month 1; Most new patients a month; Cost per new patient; Patient marketing budget, % of base (all five years); Core team pay, % of base (all five years); Build cost. The % sliders run from 30 to 200.

Create `src/utils/driverComparison.ts` with exactly this code. It has been tested against this project's engine.

```ts
import { Inputs, simulate } from '../engine.ts';

type Result = ReturnType<typeof simulate>;
export type Driver = {
  id: string;
  group: 'revenue' | 'cost';
  label: string;
  format: 'number' | 'decimal' | 'percent' | 'money';
  keys: (keyof Inputs)[]; // every input this driver covers
  value: (s: Inputs, r: Result) => number;
  worse: (s: Inputs) => Partial<Inputs>; // the same driver, 10% worse
};

const TEAM = ['teamY1', 'teamY2', 'teamY3', 'teamY4', 'teamY5'] as const;
const BUDGET = ['patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'patientBudgetY4', 'patientBudgetY5'] as const;
const mean = (s: Inputs, keys: readonly (keyof Inputs)[]) => keys.reduce((a, k) => a + Number(s[k]), 0) / keys.length;
const scale = (s: Inputs, keys: readonly (keyof Inputs)[], x: number) =>
  Object.fromEntries(keys.map((k) => [k, Number(s[k]) * x])) as Partial<Inputs>;
const at = (r: Result, m: number) => r.months.find((x) => x.m === m)!;

export const DRIVERS: Driver[] = [
  { id: 'visits', group: 'revenue', label: 'Visits per patient', format: 'number', keys: ['visitsPerPatient', 'visitsPerMonth'],
    value: (s) => s.visitsPerPatient, worse: (s) => scale(s, ['visitsPerPatient'], 0.9) },
  { id: 'fee', group: 'revenue', label: 'Average visit fee', format: 'money',
    keys: ['basicFee', 'advancedFee', 'specialistFee', 'assessmentFee', 'doctorFee', 'basicSharePct', 'advancedSharePct', 'doctorSharePct'],
    value: (_s, r) => r.unit.fee, worse: () => ({ feeScale: 0.9 }) },
  { id: 'charge', group: 'revenue', label: 'Admin charge', format: 'percent', keys: ['adminChargePct', 'doctorChargePct'],
    value: (s) => s.adminChargePct, worse: (s) => scale(s, ['adminChargePct'], 0.9) },
  { id: 'unpaid', group: 'revenue', label: 'Unpaid new patients, month 12', format: 'decimal', keys: ['freePatients', 'freeGrowthPct'],
    value: (_s, r) => at(r, 12).freePatients, worse: (s) => scale(s, ['freePatients'], 0.9) },
  { id: 'ceiling', group: 'revenue', label: 'Most new patients a month', format: 'number', keys: ['maxPatients'],
    value: (s) => s.maxPatients, worse: (s) => scale(s, ['maxPatients'], 0.9) },
  { id: 'capacity', group: 'revenue', label: 'Visits nurses can cover, month 24', format: 'number',
    keys: ['ftVisits', 'ptVisits', 'ftStart', 'ptStart', 'ftSharePct', 'ftLeavingPct', 'ptLeavingPct', 'nurseCost', 'nurseBudgetEarly',
      'nurseBudgetLater', 'nursesPerPartner', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'officeHoursPct'],
    value: (s, r) => at(r, 24).ft * s.ftVisits + at(r, 24).pt * s.ptVisits, worse: (s) => scale(s, ['ftVisits', 'ptVisits'], 0.9) },
  { id: 'patientCost', group: 'cost', label: 'Cost per new patient', format: 'money', keys: ['patientCost'],
    value: (s) => s.patientCost, worse: (s) => scale(s, ['patientCost'], 1.1) },
  { id: 'marketing', group: 'cost', label: 'Patient marketing a month, average', format: 'money', keys: [...BUDGET],
    value: (s) => mean(s, BUDGET), worse: (s) => scale(s, BUDGET, 0.9) },
  { id: 'team', group: 'cost', label: 'Core team pay a month, average', format: 'money', keys: [...TEAM, 'employerPct'],
    value: (s) => mean(s, TEAM), worse: (s) => scale(s, TEAM, 1.1) },
  { id: 'build', group: 'cost', label: 'Build cost', format: 'money', keys: ['build'],
    value: (s) => s.build, worse: (s) => scale(s, ['build'], 1.1) },
  { id: 'commission', group: 'cost', label: 'Partner commission, Bronze', format: 'percent',
    keys: ['tier1Pct', 'tier2Pct', 'tier3Pct', 'tier2From', 'tier3From', 'affiliates', 'commissionBase'],
    value: (s) => (s.affiliates ? s.tier1Pct : 0), worse: (s) => scale(s, ['tier1Pct', 'tier2Pct', 'tier3Pct'], 1.1) },
];

// First month in which total spending passes the money committed. null = it lasts all five years
export const moneyRunsOut = (r: Result, funding: number) => r.months.find((m) => m.cumulative < -funding)?.m ?? null;

// Each driver moved alone from base to scenario. Largest effect first, then largest risk
export function compareDrivers(base: Inputs, scenario: Inputs) {
  const rb = simulate(base), rs = simulate(scenario);
  const pick = (keys: (keyof Inputs)[]) => Object.fromEntries(keys.map((k) => [k, scenario[k]])) as Partial<Inputs>;
  const rows = DRIVERS.map((d) => {
    const changed = d.keys.some((k) => scenario[k] !== base[k]);
    const alone = changed ? simulate({ ...base, ...pick(d.keys) }) : rb;
    return {
      id: d.id, group: d.group, label: d.label, format: d.format, changed,
      base: d.value(base, rb), scenario: d.value(scenario, rs),
      effect: alone.fiveYearCash - rb.fiveYearCash, // change in five-year cash
      lastingProfit: alone.breakEvenMonth, lastingProfitMoved: alone.breakEvenMonth !== rb.breakEvenMonth,
      tenPercentWorse: simulate({ ...base, ...d.worse(base) }).fiveYearCash - rb.fiveYearCash,
    };
  }).sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect) || Math.abs(b.tenPercentWorse) - Math.abs(a.tenPercentWorse));
  const covered = new Set<string>([...DRIVERS.flatMap((d) => d.keys), 'funding']);
  const others = (Object.keys(base) as (keyof Inputs)[]).filter((k) => !covered.has(k) && scenario[k] !== base[k]);
  const othersEffect = others.length ? simulate({ ...base, ...pick(others) }).fiveYearCash - rb.fiveYearCash : 0;
  return { base: rb, scenario: rs, rows, others, othersEffect };
}
```

Check it with a test. Cautious against base must give these results, within RM1:

| Driver | Effect on five-year cash | Lasting profit | 10% worse |
|---|---|---|---|
| Visits per patient | -1,033,216 | never | -351,548 |
| Cost per new patient | -899,561 | month 50 | -184,222 |
| Admin charge | -529,220 | month 26 | -441,017 |
| Most new patients a month | -505,125 | month 26 | -161,185 |
| Visits nurses can cover, month 24 | -463,063 | month 39 | -5,214 |
| Unpaid new patients, month 12 | -421,381 | month 26 | -43,318 |
| Build cost | -70,000 | month 26 | -18,000 |
| Average visit fee | 0 | month 26 | -419,663 |

The money runs out in month 32, and the one other changed setting (`preLaunchMonths`) costs 11,657.

## 4. Pages 2 to 7

Every chart compares base with scenario, and "a year" charts show years 1 to 5.

| Page | Headline | Key figures | Charts |
|---|---|---|---|
| Price | UNICSMED keeps RM35.51 of each RM250 visit | Patient pays; UNICSMED income per visit; Kept after visit costs | Where the patient's money goes; UNICSMED income a year |
| Patients | Each patient earns 1.4 times what it costs to win one | Earned per patient; Cost per new patient; Times earned back (aim for 3) | New patients a month; Visits a month; Scenario visits against visits needed to break even |
| Nurses | Enough nurses and doctors for every visit, or x% of visits are lost because nobody is free | Visits lost; Full-timer earns, month 12; Partner commission, 5 years | Nurses working at year end; Full-timers' time booked; Partner earnings per booking at Bronze, Silver and Gold |
| Costs | Running costs rise from RM15k a month in year 1 to RM47k in year 3 | Running costs, year 1; Running costs, year 3; Visits to break even, year 3 | Running costs a month; Five-year total by type |
| Cash | RM800k falls short by RM793k, or covers the plan with RM x to spare | Funding needed; Money lasts; Money back | Cash over five years, with a dashed line where the money committed is spent and a dot at the month it runs out; Result each year |
| Verdict | Not viable as set: 3 of 8 tests pass | Scenario verdict; Chance of getting the money back; Tests passed | Table of the eight tests with Pass or Fail for base and scenario; three legal questions |

The example numbers are the Cautious case. Headlines must be calculated, never typed in. On Costs, running costs leave out visit costs and partner commission.

Legal questions on the Verdict page, one line each: Does UNICSMED need a licence under Act 586? Can freelance nurses hold a valid practising certificate? Does paying partners to recruit need an agency licence?

## 5. Which variables go on which page

Visible first, then under "More settings". Every one of the 90 inputs must appear on exactly one of pages 2 to 7, except that `adminChargePct`, `patientCost` and the other Profit drivers shortcuts also appear on page 1.

- **Price:** basicFee, advancedFee, bookingFee, adminChargePct, boughtViaUnicsmedPct. More: specialistFee, assessmentFee, basicSharePct, advancedSharePct, bookingFeeOnTop, chargeOnConsumables, doctorFee, doctorChargePct, doctorSharePct, consumables, productMarginPct, shippingPct, lateCancelPct, gatewayPct, gatewayFlat, messaging, insurance, refundPct.
- **Patients:** patientCost, patientBudgetY1, patientBudgetY2, patientBudgetY3, freePatients, visitsPerPatient. More: patientBudgetY4, patientBudgetY5, freeGrowthPct, maxPatients, visitsPerMonth, officeHoursPct.
- **Nurses:** nurseCost, nurseBudgetEarly, nurseBudgetLater, nursesPerPartner, tier1Pct, tier2Pct, tier3Pct. More: affiliates, commissionBase, tier2From, tier3From, partnersStart, partnersJoining, partnersLeavingPct, ftSalaried, ftStart, ftSharePct, ftVisits, ftLeavingPct, travelPay, ptStart, ptVisits, ptLeavingPct, docStart, docJoining, docVisits, docLeavingPct, doctorCost, onboardingCost.
- **Costs:** teamY1, teamY2, teamY3, officeStartMonth, officeRent, visitsPerHire. More: teamY4, teamY5, employerPct, hirePay, firstHireMonth, officeSetup, otherRunning, penTest, useCloudflare, otherSoftwareUsd, mbPerVisit, usdRate.
- **Cash:** funding, build, legal, preLaunchMonths.
- **Verdict:** requiredReturnPct, minNursePay, minDoctorPay, ftIncome.

## 6. Where the existing features go

- "More" menu: Actual results, Saved scenarios, Download Excel, PDF report, Engine tests. Actual results and Saved scenarios open as their own pages without a left panel.
- The risk simulation feeds "Chance of getting the money back" on the Verdict page. Put its histogram and uncertainty choice behind "See the range". Run it in the Web Worker only when that page or the PDF report is open.
- Five-year table: behind "See the full table" on Cash. Provider workload table: the same on Nurses. Milestones table: the same on Patients.
- Remove the old hero section, sticky bar, long assumptions form, separate profit driver ranking and single-page waterfall once their content is on the new pages.
- Keep the PDF report and Excel file as they are.

## 7. Check before finishing

1. Run the type check, all tests and the production build. Add the driver test above and a test that every input appears on a page.
2. Open all seven pages at 1280px and 360px. Confirm there is no sideways scroll, no text below 13px and no page over its word limit.
3. Change one slider on each page. The change must carry to every other page, and one Undo must reverse it.
4. Show me the results, and list anything you could not do.
