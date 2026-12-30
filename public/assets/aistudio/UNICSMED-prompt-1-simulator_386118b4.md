# UNICSMED viability simulator: build the app

Build a React and TypeScript single-page web app called **UNICSMED viability simulator**. It helps UNICSMED, a Malaysian healthcare company, decide whether to launch "Wound Care On Demand", a platform where patients book freelance nurses for wound care at home. The user changes assumptions and sees at once whether the business is viable, how much funding it needs and which metrics drive profit.

Rules for this build:

- Everything runs in the browser. No backend, no login and no Gemini API calls.
- All calculations must come from the engine code below. Put it in `src/engine.ts` exactly as written. Do not rewrite, simplify or "improve" the formulas, and do not calculate results anywhere else.
- Currency is Malaysian ringgit, shown as RM1,234, RM123k or RM1.23m. Use a true minus sign before RM for negatives.
- Write plain English for business owners. Do not use NPV, LTV, CAC or EBITDA on screen.

## Business model

- Patients pay a visit fee set by tier, plus consumables. A RM50 booking fee is credited against the bill, or charged on top if that option is chosen.
- The nurse receives the visit fee less UNICSMED's admin charge. Nurse payouts are not UNICSMED income.
- UNICSMED also earns a margin on dressings it sells to nurses, and half of any forfeited booking fee.
- New patients start low and grow monthly up to a ceiling. Each has one First Assessment, then follow-ups.
- Visits above nurse capacity are lost.
- Results cover the months before launch plus 60 months after. They are before tax, at today's prices.

## Calculation engine: `src/engine.ts`

```ts
export type Inputs = {
  basicFee: number; advancedFee: number; specialistFee: number; assessmentFee: number;
  basicSharePct: number; advancedSharePct: number; adminChargePct: number; minNursePay: number;
  startPatients: number; growthPct: number; maxPatients: number; visitsPerPatient: number;
  visitsPerMonth: number; marketingPerPatient: number; lateCancelPct: number;
  startNurses: number; nursesJoining: number; nursesLeavingPct: number; visitsPerNurse: number; onboardingCost: number;
  consumables: number; boughtViaUnicsmedPct: number; productMarginPct: number; shippingPct: number;
  gatewayPct: number; gatewayFlat: number; messaging: number; insurance: number; refundPct: number; supportPer1000: number;
  team: number; cloud: number; overhead: number; penTest: number; build: number; legal: number;
  preLaunchMonths: number; funding: number; requiredReturnPct: number;
  bookingFeeOnTop: boolean; chargeOnConsumables: boolean;
  feeScale: number; // always 1 in the UI; used by sensitivity and risk runs to scale all four fees
};

export type Month = {
  m: number; newPatients: number; demand: number; visits: number; nurses: number; utilisation: number;
  billings: number; income: number; visitCosts: number; marketing: number; fixed: number; net: number; cumulative: number;
};

const BOOKING_FEE = 50;
const FORFEIT_SHARE = 0.5; // UNICSMED's half of a forfeited booking fee

export function unitEconomics(s: Inputs) {
  const basic = Math.min(100, s.basicSharePct) / 100;
  const advanced = Math.min(1 - basic, s.advancedSharePct / 100);
  const followUpFee = (basic * s.basicFee + advanced * s.advancedFee + (1 - basic - advanced) * s.specialistFee) * s.feeScale;
  const v = Math.max(1, s.visitsPerPatient);
  const avgFee = (s.assessmentFee * s.feeScale + followUpFee * (v - 1)) / v;
  const charge = s.adminChargePct / 100;
  const onTop = s.bookingFeeOnTop ? BOOKING_FEE : 0;
  const patientPays = avgFee + s.consumables + onTop;
  const commission = avgFee * charge + (s.chargeOnConsumables ? s.consumables * charge : 0);
  const productMargin = s.consumables * (s.boughtViaUnicsmedPct / 100) * (s.productMarginPct - s.shippingPct) / 100;
  const late = s.lateCancelPct / 100;
  const latePerVisit = late / (1 - late); // late cancellations per completed visit
  const forfeitGross = latePerVisit * BOOKING_FEE * FORFEIT_SHARE;
  const forfeitNet = forfeitGross - latePerVisit * (BOOKING_FEE * s.gatewayPct / 100 + s.gatewayFlat);
  const gateway = patientPays * s.gatewayPct / 100 + 2 * s.gatewayFlat; // booking fee, then balance
  const refunds = patientPays * s.refundPct / 100;
  const support = s.supportPer1000 / 1000;
  const contribution = commission + productMargin + onTop + forfeitNet - gateway - refunds - s.messaging - s.insurance - support;
  const income = commission + productMargin + onTop + forfeitGross;
  const nurseKeeps = avgFee - commission;
  return { avgFee, patientPays, commission, productMargin, forfeitNet, gateway, refunds, support, contribution, income, nurseKeeps };
}

export function simulate(s: Inputs) {
  const unit = unitEconomics(s);
  const v = Math.max(1, s.visitsPerPatient);
  const perMonth = Math.max(1, s.visitsPerMonth);
  const cohortMonths = Math.ceil(v / perMonth);
  const fixedMonthly = s.team + s.cloud + s.overhead + s.penTest / 12;
  const discount = Math.pow(1 + s.requiredReturnPct / 100, 1 / 12);
  const oneOff = s.build + s.legal + s.penTest + s.startNurses * s.onboardingCost;
  const months: Month[] = [];
  const arrivals: number[] = [];
  let cumulative = 0, npv = 0, lowest = 0, lowestMonth = 0, k = 0;
  let breakEvenMonth: number | null = null, paybackMonth: number | null = null;

  const record = (row: Omit<Month, 'cumulative'>) => {
    cumulative += row.net;
    npv += row.net / Math.pow(discount, k++);
    if (cumulative < lowest) { lowest = cumulative; lowestMonth = row.m; }
    months.push({ ...row, cumulative });
  };

  if (s.preLaunchMonths < 1) { cumulative = -oneOff; npv = -oneOff; lowest = -oneOff; }
  for (let i = 0; i < s.preLaunchMonths; i++) {
    const fixed = fixedMonthly / 2 + (i === 0 ? oneOff : 0); // half of running costs before launch
    record({ m: i - s.preLaunchMonths + 1, newPatients: 0, demand: 0, visits: 0, nurses: 0, utilisation: 0,
      billings: 0, income: 0, visitCosts: 0, marketing: 0, fixed, net: -fixed });
  }

  let nurses = s.startNurses;
  for (let m = 1; m <= 60; m++) {
    const newPatients = Math.min(s.maxPatients, s.startPatients * Math.pow(1 + s.growthPct / 100, m - 1));
    arrivals.push(newPatients);
    let demand = 0;
    for (let j = 0; j < cohortMonths && j < m; j++) demand += arrivals[m - 1 - j] * Math.min(perMonth, v - j * perMonth);
    if (m > 1) nurses = nurses * (1 - s.nursesLeavingPct / 100) + s.nursesJoining;
    const capacity = nurses * s.visitsPerNurse;
    const visits = Math.min(demand, capacity); // demand above capacity is lost
    const marketing = newPatients * s.marketingPerPatient + (m > 1 ? s.nursesJoining * s.onboardingCost : 0);
    const net = visits * unit.contribution - marketing - fixedMonthly;
    // Both months only count if never lost again within the 60 months
    if (net >= 0) { breakEvenMonth ??= m; } else breakEvenMonth = null;
    record({ m, newPatients, demand, visits, nurses, utilisation: demand / (capacity || 1),
      billings: visits * unit.patientPays, income: visits * unit.income,
      visitCosts: visits * (unit.income - unit.contribution), marketing, fixed: fixedMonthly, net });
    if (cumulative >= 0) { paybackMonth ??= m; } else paybackMonth = null;
  }

  const afterMarketing = unit.contribution - s.marketingPerPatient / v;
  return {
    unit, months, fixedMonthly, oneOff, npv, breakEvenMonth, paybackMonth, lowestMonth,
    fundingNeeded: -lowest, fiveYearCash: cumulative, patientValue: unit.contribution * v,
    breakEvenVisits: afterMarketing > 0 ? (fixedMonthly + s.nursesJoining * s.onboardingCost) / afterMarketing : null,
  };
}
```

## Inputs

Show each as a labelled number box with a matching slider and its help text. Clamp values to the range.

**Prices and admin charge**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| basicFee | Basic Dressing fee | RM | 160 | 60 | 400 | 5 | Market check: from RM150 to RM160 |
| advancedFee | Advanced Wound Care fee | RM | 220 | 80 | 500 | 5 | Assumed; spec leaves it to be set |
| specialistFee | Specialist (NPWT) fee | RM | 320 | 100 | 800 | 10 | Assumed; confirm with clinical lead |
| assessmentFee | First Assessment fee | RM | 200 | 0 | 500 | 5 | Assumed; required for every new patient |
| basicSharePct | Follow-ups at Basic tier | % | 50 | 0 | 100 | 1 | - |
| advancedSharePct | Follow-ups at Advanced tier | % | 40 | 0 | 100 | 1 | The rest are Specialist |
| adminChargePct | Admin charge on visit fees | % | 25 | 5 | 60 | 1 | Open question in the spec |
| minNursePay | Lowest pay per visit nurses accept | RM | 110 | 40 | 300 | 5 | Assumed; ask 10 nurses before launch |

**Patient demand**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| startPatients | New patients in month 1 | number | 15 | 1 | 200 | 1 | Assumed; the pilot will show this |
| growthPct | Monthly growth in new patients | % | 8 | 0 | 30 | 0.5 | Assumed |
| maxPatients | Most new patients per month | number | 200 | 10 | 1500 | 10 | Your ceiling for the launch area |
| visitsPerPatient | Visits per patient | number | 12 | 1 | 60 | 1 | Assumed; includes the First Assessment |
| visitsPerMonth | Visits per patient per month | number | 10 | 1 | 30 | 1 | Spec: a dressing change every 2 to 3 days |
| marketingPerPatient | Marketing cost per new patient | RM | 120 | 0 | 1000 | 10 | Assumed; clinic referrals lower it |
| lateCancelPct | Late cancellations and no-shows | % | 4 | 0 | 30 | 1 | RM50 booking fee is forfeited |

**Nurse supply**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| startNurses | Active nurses at launch | number | 15 | 1 | 200 | 1 | Spec: pilot with 10 to 20 |
| nursesJoining | Nurses joining per month | number | 3 | 0 | 50 | 1 | Assumed |
| nursesLeavingPct | Nurses leaving per month | % | 3 | 0 | 20 | 0.5 | Assumed |
| visitsPerNurse | Visits per nurse per month | number | 40 | 5 | 150 | 1 | Assumed; most will be part-time |
| onboardingCost | Cost to onboard one nurse | RM | 150 | 0 | 1000 | 10 | Selfie and ID check, review time |

**Dressings and products**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| consumables | Consumables billed per visit | RM | 40 | 0 | 300 | 5 | Assumed |
| boughtViaUnicsmedPct | Bought through UNICSMED | % | 70 | 0 | 100 | 5 | Assumed |
| productMarginPct | Margin over dealer price | % | 25 | 0 | 60 | 1 | Share of the nurse price |
| shippingPct | Shipping and handling | % | 8 | 0 | 30 | 1 | Share of the nurse price |

**Cost of each visit**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| gatewayPct | Payment fee, percentage | % | 1.5 | 0 | 5 | 0.1 | Market check: wallets 1.5% |
| gatewayFlat | Payment fee, flat, per payment | RM | 1 | 0 | 3 | 0.05 | Two payments per visit |
| messaging | WhatsApp, codes and maps | RM | 1.5 | 0 | 10 | 0.5 | Assumed |
| insurance | Insurance and incident reserve | RM | 3 | 0 | 30 | 0.5 | Assumed; get a broker quote |
| refundPct | Refunds and unpaid balances | % | 1.5 | 0 | 10 | 0.5 | Of the patient bill |
| supportPer1000 | Support staff per 1,000 visits | RM | 5000 | 0 | 20000 | 500 | Assumed; grows with volume |

**Running and launch costs**

| Key | Label | Unit | Base | Min | Max | Step | Help text |
|---|---|---|---|---|---|---|---|
| team | Core team per month | RM | 22000 | 0 | 150000 | 1000 | Operations, clinical lead, 24/7 on-call, data protection |
| cloud | Cloud, security, software per month | RM | 4000 | 0 | 30000 | 500 | Google Cloud, Cloudflare |
| overhead | Office, store, legal, insurance per month | RM | 7000 | 0 | 60000 | 500 | Assumed |
| penTest | Penetration test per year | RM | 35000 | 0 | 150000 | 1000 | Spec requires one yearly; get quotes |
| build | Build and integration, one-off | RM | 180000 | 0 | 1500000 | 5000 | Assumed; AI Studio build plus engineers |
| legal | Legal and licensing, one-off | RM | 50000 | 0 | 500000 | 5000 | Assumed |
| preLaunchMonths | Months before first visit | number | 4 | 0 | 24 | 1 | Half of running costs are paid in this time |
| funding | Money UNICSMED can commit | RM | 800000 | 0 | 5000000 | 25000 | Your decision |
| requiredReturnPct | Return UNICSMED requires per year | % | 15 | 0 | 40 | 1 | Used to discount later cash |

**Two options, in the prices group**

- `bookingFeeOnTop`: "RM50 booking fee", either "Credited against the bill" (base, false) or "Charged on top, kept by UNICSMED" (true).
- `chargeOnConsumables`: "Admin charge on consumables", No (base, false) or Yes (true).

`feeScale` is always 1 and is never shown. The Specialist share is whatever remains after Basic and Advanced; if those two exceed 100, reduce the one the user is not editing.

## Scenarios

"Base case" uses the base values above. The others change only these:

- Cautious: adminChargePct 22, startPatients 8, growthPct 5, maxPatients 120, visitsPerPatient 8, marketingPerPatient 200, visitsPerNurse 30, build 250000, preLaunchMonths 6
- Ambitious: startPatients 25, growthPct 10, maxPatients 350, visitsPerPatient 14, marketingPerPatient 90, nursesJoining 5, visitsPerNurse 45

## Six viability tests

1. **Each visit makes money**: `unit.contribution` > 0
2. **A patient is worth at least 3 times the cost to win them**: `patientValue` >= 3 × `marketingPerPatient`, or marketing is 0
3. **Monthly break-even within 24 months of launch**: `breakEvenMonth` is not null and <= 24
4. **The money committed covers the deepest point**: `fundingNeeded` <= `funding`
5. **Beats the required yearly return**: `npv` >= 0
6. **Nurses earn enough to stay**: `unit.nurseKeeps` >= `minNursePay`

Verdict: `npv` below 0 is "Not viable as set". All six passing is "Viable". Anything else is "Viable with fixes".

## Profit driver ranking

For each driver, run the engine with that one input 10% better and show the change in `fiveYearCash`. Sort from largest to smallest and draw bars, with the top three in the accent colour.

- Higher is better: `feeScale` (label it "Average visit fee" and display `unit.avgFee`), `adminChargePct`, `visitsPerPatient`, `startPatients`, `growthPct`, `maxPatients`, `visitsPerNurse`, `nursesJoining`, `productMarginPct`.
- Lower is better: `marketingPerPatient`, `team`, `build`, `supportPer1000`.

Beside each bar, show the value at which `fiveYearCash` reaches exactly zero with everything else unchanged. Step from the current value towards the limit of its range (0.3 to 3 for `feeScale`) in 80 small steps until the sign changes, then bisect. Use this wording:

- Five-year cash is negative now: "Raise to X" or "Cut to X", or "Cannot fix it alone" if no value works.
- Five-year cash is positive now: "Keep above X" or "Keep below X", or "Not critical by itself".
- For the two nurse supply drivers, if 10% changes the result by less than RM5,000: "Enough nurses at this volume".

## Risk simulation

Run 2,000 simulations with a fixed random seed, so the same inputs always give the same result. In each, multiply the inputs below by a random factor from a triangular distribution that peaks at 1. The two figures are the largest fall and largest rise.

| Input | Fall | Rise |
|---|---|---|
| feeScale | 12% | 12% |
| startPatients, maxPatients | 40% | 40% |
| growthPct | 40% | 30% |
| visitsPerPatient, nursesJoining | 35% | 35% |
| visitsPerNurse | 30% | 30% |
| marketingPerPatient | 20% | 50% |
| team | 10% | 35% |
| build | 10% | 50% |
| legal | 10% | 60% |
| preLaunchMonths, rounded to a whole month | 10% | 80% |

A selector, "How uncertain are the assumptions?", scales both figures: "Tested in a pilot" × 0.5, "Informed estimates" × 1 (default), "Mostly guesses" × 1.5.

Show the share of runs with `fiveYearCash` >= 0 as "N in 100 chance of getting the money back in five years". Say "Over 99" or "Under 1" at the extremes, never 100 or 0. Add a histogram, the middle result, the one-in-ten low and high, and how often `funding` was enough. Wait 150 ms after the last input change, and use a Web Worker if typing ever lags.

## Page, top to bottom

1. **First screen**, deep green. Scenario buttons, the verdict as a full-sentence headline, one line on break-even visits and funding, a large chart of cumulative cash, and four figures: visits a month to break even, funding needed, kept per visit, and cash after five years. On the chart, fill below zero in coral and above zero in pale lime. Mark the deepest point and the month the money is back. Hovering or touching shows that month's figures.
2. **Sticky bar** that stays visible while the user edits: verdict, break-even month, funding, five-year cash and a "Change assumptions" link.
3. **Six tests**, each with Pass or Fail and the actual numbers.
4. **The metrics that decide profit**: the driver ranking.
5. **Set the assumptions**: all inputs by group, with Undo and Reset to base case.
6. **Where one visit's money goes**: a waterfall in this order: patient pays, nurse keeps, cost of dressings, product margin, forfeited booking fees, payment fees, refunds, messages and insurance, support staff, UNICSMED keeps. It must add up exactly.
7. **Risk simulation**.
8. **Milestones**: a table for months 3, 6, 12, 24, 36 and 60 with new patients, visits, active nurses, share of nurse time booked, monthly result and cash to date. Say how many visits are lost if nurses are full.
9. **Five-year result**: before launch and years 1 to 5, with paid by patients, UNICSMED income, visit costs, marketing and nurse onboarding, fixed and one-off costs, and result before tax. If there are no months before launch, still show the one-off costs there.
10. **Compare scenarios**: current settings, the three presets and any the user has saved, with load and delete.
11. **What the numbers cannot settle**: whether UNICSMED needs an Act 586 licence; whether freelance nurses can hold a valid practising certificate or UNICSMED must employ them; which licence it needs as a medical device distributor; and that tax, stock purchases and payment timing are left out.

State near the top that all inputs are starting assumptions for UNICSMED to replace.

## Design

- Colours: deep green #00463C, white, pale lime #E6F5C8, coral #FF6F59 for losses and warnings. Support dark mode.
- Fonts: Inter Tight for headings, Inter for text. Nothing smaller than 13px.
- Must work on a 360px phone with no sideways page scroll. Wide tables scroll inside their own box.
- Every control has a label, a visible keyboard focus and a touch target of at least 44px. Never rely on colour alone.
- Remember the user's inputs and saved scenarios in localStorage.

## Tests the build must pass

Write these as automated unit tests, show me the results, and fix any mismatch before finishing. Allow a difference of 1 in the last digit.

| Case | contribution | breakEvenVisits | breakEvenMonth | paybackMonth | fundingNeeded | fiveYearCash | npv |
|---|---|---|---|---|---|---|---|
| Cautious | 31.03 | 6032 | null | null | 2492529 | -2492529 | -1836472 |
| Base case | 37.03 | 1345 | 28 | null | 903773 | -77104 | -350414 |
| Ambitious | 37.03 | 1198 | 15 | 28 | 564836 | 3621894 | 1964496 |
| Base, adminChargePct 30 | 47.03 | 982 | 24 | 45 | 776872 | 828424 | 203550 |
| Base, bookingFeeOnTop true | 85.53 | 481 | 14 | 30 | 525629 | 4314707 | 2336310 |

Also check that for every case the monthly `net` values add up to `fiveYearCash`.
