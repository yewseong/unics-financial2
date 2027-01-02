import { describe, expect, it } from 'vitest';
import { partnerCommission, partnerPay, peopleWon, simulate, visitEconomics } from '../src/engine.ts';
import { BASE_INPUTS, DEFAULT_ASSUMPTIONS_METADATA, INPUT_CATEGORIES, PRESET_SCENARIOS } from '../src/constants/presets.ts';
import { PAGE_INPUTS } from '../src/constants/pageInputs.ts';
import { compareDrivers, moneyRunsOut } from '../src/utils/driverComparison.ts';
import { at, bookingFeeNeeded, capacity, careRatio, patientSplit, payouts, total, visitMargin } from '../src/utils/pageFigures.ts';
import { checkViabilityTests } from '../src/utils/viability.ts';
import { calculateNurseCost, checkMonthlyWarnings, createEmptyActualMonth } from '../src/utils/actuals.ts';
import { sanitizeInputs } from '../src/utils/storage.ts';
import { formatRM } from '../src/utils/format.ts';
import { monthAmounts, yearAmounts } from '../src/utils/profitAndLoss.ts';
import { workings } from '../src/utils/workings.ts';
import { directCosts } from '../src/utils/directCosts.ts';

const B = BASE_INPUTS;
const preset = (id: string) => PRESET_SCENARIOS.find((p) => p.id === id)!.inputs;

describe('Pricing rules', () => {
  it('RM20 booking fee at 50% gives RM10 each, for nurses and doctors', () => {
    const s = { ...B, bookingFee: 20, adminChargePct: 50, doctorChargePct: 50 };
    for (const kind of ['nurse', 'doctor'] as const) {
      const v = visitEconomics(s, kind);
      expect(v.commission).toBe(10);
      expect(v.providerKeeps).toBeCloseTo(v.fee - 10, 6);
    }
  });
  it('the admin charge is never more than the booking fee', () => {
    expect(visitEconomics({ ...B, adminChargePct: 100 }, 'nurse').commission).toBe(50);
    expect(visitEconomics({ ...B, adminChargePct: 500 }, 'nurse').commission).toBe(50);
  });
  it('patients pay only the booking fee online, and the rest directly', () => {
    const v = visitEconomics(B, 'nurse');
    expect(v.booking).toBe(50);
    expect(v.direct).toBeCloseTo(v.fee + B.consumables - 50, 6);
    expect(v.refunds).toBeCloseTo(50 * 0.015, 6);
    expect(v.gateway).toBeCloseTo((50 * 0.015 + 1) / 0.96, 6); // 4% of bookings are cancelled late, and were paid too
  });
  it('the splits add up', () => {
    const add = (o: Record<string, number>) => Object.values(o).reduce((a, x) => a + x, 0);
    for (const p of PRESET_SCENARIOS) for (const more of [{}, { bookingFeeOnTop: true }, { bookingFee: 300 }, { bookingFee: 0 }]) {
      const s = { ...p.inputs, ...more }, r = simulate(s);
      expect(add(patientSplit(r))).toBeCloseTo(r.unit.patientPays, 6);
      expect(add(visitMargin(s, r))).toBeCloseTo(r.keptPerVisit, 6);
    }
  });
});

describe('Recruitment, capacity and subscriptions', () => {
  it('people won is budget divided by cost, rounded up', () => {
    expect(peopleWon(3000, 120)).toBe(25);
    expect(peopleWon(7000, 120)).toBe(59);
    expect(peopleWon(0, 120)).toBe(0);
    const r = simulate(B);
    expect(at(r, 13).paidPatients).toBe(59);
    expect(at(r, 13).patientMarketing).toBe(7000);
    expect(at(r, 12).newNurses - at(r, 12).partnerNurses).toBeCloseTo(1, 6);
  });
  it('capacity is patients a day times days a month', () => {
    expect(capacity(B, simulate(B)).map((c) => c.perDay * c.days)).toEqual([88, 16, 10]);
  });
  it('nurse to patient ratio counts doctors, and patients until their last visit', () => {
    const s = { ...B, visitsPerPatient: 12, visitsPerMonth: 6 }, r = simulate(s), m = at(r, 12), c = careRatio(s, r, 12);
    expect(c.people).toBeCloseTo(m.ft + m.pt + m.doctors, 6);
    expect(c.patients).toBe(at(r, 11).newPatients + m.newPatients); // two months of care
    expect(c.each).toBeCloseTo(c.patients / c.people, 6);
    expect(careRatio(B, simulate(B), 12).text).toBe('1 : 1.4');
  });
  it('every active nurse and doctor pays the subscription', () => {
    const m = at(simulate(B), 24);
    expect(m.subscriptions).toBeCloseTo((m.ft + m.pt + m.doctors) * 50, 6);
  });
  it('booking fees collected = payouts + what UNICSMED keeps of them', () => {
    const r = simulate(B), m = at(r, 24), n = r.kinds.nurse, d = r.kinds.doctor, nurses = m.ftVisits + m.ptVisits;
    const kept = nurses * (n.commission + n.forfeitGross) + m.docVisits * (d.commission + d.forfeitGross);
    expect(m.payFt + m.payPt + m.payDoc + kept).toBeCloseTo(m.billings, 6);
    expect(payouts(m).all).toBeCloseTo(m.payFt + m.payPt + m.payDoc + m.affiliate, 6);
  });
});

describe('Partner commission', () => {
  it('pays a fixed amount for each subscriber, by tier', () => {
    expect([4, 5, 20, 21, 50, 51].map((n) => partnerPay(B, n).pay)).toEqual([0, 25, 100, 210, 500, 765]);
  });
  it('or one fixed sum for the tier', () => {
    const s = { ...B, commissionPerSubscriber: false, tier1Pay: 100, tier2Pay: 300, tier3Pay: 500 };
    expect([4, 5, 20, 21, 50, 51].map((n) => partnerPay(s, n).pay)).toEqual([0, 100, 100, 300, 300, 500]);
  });
  it('each tier can be changed on its own, and never passes the subscriptions', () => {
    expect(partnerPay({ ...B, tier2Pay: 12 }, 30).pay).toBe(360);
    expect(partnerPay({ ...B, tier3Pay: 400 }, 60).pay).toBe(3000);
  });
  it('adds up across partners: 10 partners with 100 subscribers', () => {
    // 2 partners have 30 each at RM10, 3 have 10 each at RM5, 5 have 2 each at nothing
    expect(partnerCommission(B, 10, 100)).toBeCloseTo(600 + 150, 6);
  });
});

describe('Scenarios', () => {
  it.each([['cautious', -2089173, 2089173, null, null], ['base', -1110254, 1110254, null, null], ['ambitious', 2691616, 290713, 1, 18]] as const)(
    '%s gives the expected result', (id, cash, funding, lasting, payback) => {
      const r = simulate(preset(id));
      expect(Math.round(r.fiveYearCash)).toBe(cash);
      expect(Math.round(r.fundingNeeded)).toBe(funding);
      expect(r.breakEvenMonth).toBe(lasting);
      expect(r.paybackMonth).toBe(payback);
      expect(total(r, 'net', -99)).toBeCloseTo(r.fiveYearCash, 4);
    });
  it('money runs out in month 47 in the base case', () => {
    expect(moneyRunsOut(simulate(B), B.funding)).toBe(47);
    expect(checkViabilityTests(B, simulate(B)).verdict).toBe('Not viable as set');
  });
  it('the booking fee needed is the lowest that gives the money back', () => {
    expect(bookingFeeNeeded(B)).toBe(80);
    expect(simulate({ ...B, bookingFee: 80 }).fiveYearCash).toBeGreaterThanOrEqual(0);
    expect(simulate({ ...B, bookingFee: 79 }).fiveYearCash).toBeLessThan(0);
    expect(bookingFeeNeeded(preset('ambitious'))).toBe(30);
  });
  it('ranks the drivers', () => {
    const { rows } = compareDrivers(B, preset('ambitious'));
    expect(rows[0].id).toBe('charge');
    expect(Math.round(rows[0].effect)).toBe(973225);
  });
});

describe('Profit and loss', () => {
  it('agrees with the simulation in every month', () => {
    for (const p of PRESET_SCENARIOS) for (const more of [{}, { bookingFee: 0 }, { subscription: 0 }, { preLaunchMonths: 0 }, { bookingFeeOnTop: true }]) {
      const s = { ...p.inputs, ...more }, r = simulate(s);
      for (const m of r.months) {
        const a = monthAmounts(s, r, m);
        expect(a.revenue).toBeCloseTo(m.income, 6);
        expect(a.direct).toBeCloseTo(m.visitCosts + m.affiliate, 6);
        expect(a.result).toBeCloseTo(m.net, 6);
      }
    }
  });
  it('the years add up to five-year cash', () => {
    const r = simulate(B), years = yearAmounts(B, r);
    expect(years.map((y) => y.name)).toEqual(['Before launch', 'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Total']);
    expect(years.slice(0, 6).reduce((a, y) => a + y.amounts.result, 0)).toBeCloseTo(r.fiveYearCash, 4);
    expect(years[6].amounts.result).toBeCloseTo(r.fiveYearCash, 4);
  });
});

describe('Workings spreadsheet', () => {
  it('counts patients, nurses and doctors the same as the simulation in every month', () => {
    for (const p of PRESET_SCENARIOS) for (const more of [{}, { affiliates: false }, { freePatients: 15, freeGrowthPct: 5 }, { patientBudgetY5: 900000 }, { visitsPerPatient: 35 }, { visitsPerPatient: 1 }]) {
      const s = { ...p.inputs, ...more }, r = simulate(s), w = workings(s, r);
      for (let m = 1; m <= 60; m++) {
        const a = w.patientRows[m - 1], b = w.nurseRows[m - 1], app = at(r, m);
        expect(a.new).toBeCloseTo(app.newPatients, 8);
        expect(a.active).toBeCloseTo(careRatio(s, r, m).patients, 8);
        const mine = [b.new, b.ftEnd, b.ptEnd, b.docEnd, b.partnerEnd];
        [app.newNurses, app.ft, app.pt, app.doctors, app.partners].forEach((x, i) => expect(mine[i]).toBeCloseTo(x, 8));
      }
    }
  });
});

describe('Direct costs spreadsheet', () => {
  it('adds up to the direct costs in the profit and loss in every month', () => {
    for (const p of PRESET_SCENARIOS) for (const more of [{}, { bookingFee: 0 }, { bookingFee: 900 }, { subscription: 0 }, { bookingFeeOnTop: true }, { affiliates: false }, { commissionPerSubscriber: !p.inputs.commissionPerSubscriber }, { tier1From: 1, tier1Pay: 90, nursesPerPartner: 2 }, { basicSharePct: 80, advancedSharePct: 40 }]) {
      const s = { ...p.inputs, ...more }, r = simulate(s), d = directCosts(s, r);
      for (let m = 1; m <= 60; m++) {
        const a = monthAmounts(s, r, at(r, m)), c = d.costRows[m - 1];
        expect(c.payment + c.subFees).toBeCloseTo(a.payment, 6);
        expect(c.refunds).toBeCloseTo(a.refunds, 6);
        expect(c.messages + c.insurance).toBeCloseTo(a.messages, 6);
        expect(c.commission).toBeCloseTo(a.commission, 6);
        expect(c.total).toBeCloseTo(a.direct, 6);
      }
    }
  });
});

describe('No limit on new patients', () => {
  it('a bigger budget always brings more patients, and old saved limits are ignored', () => {
    const big = { ...B, patientBudgetY5: 1200000 };
    expect(at(simulate(big), 60).newPatients).toBe(10000);
    const old = sanitizeInputs({ ...big, maxPatients: 200 });
    expect(old).toEqual({ inputs: big, wasMigrated: false });
  });
});

describe('Inputs and saved work', () => {
  it('every input has a definition, a note and one page', () => {
    const expected = Object.keys(B).filter((k) => k !== 'feeScale').sort();
    const defined = INPUT_CATEGORIES.flatMap((c) => [...c.fields, ...(c.choices ?? [])]);
    expect(defined.map((f) => f.key as string).sort()).toEqual(expected);
    for (const f of defined) expect(f.base).toBe(B[f.key]);
    expect(Object.keys(DEFAULT_ASSUMPTIONS_METADATA).sort()).toEqual(expected);
    const { drivers, payouts: shortcuts, pnl, ...rest } = PAGE_INPUTS;
    expect(Object.values(rest).flatMap((p) => [...p.visible, ...p.more] as string[]).sort()).toEqual(expected);
    expect([...drivers.visible, ...shortcuts.visible, ...pnl.visible].every((k) => expected.includes(k))).toBe(true);
  });
  it('work saved under the old rules does not carry the old admin charge over', () => {
    const { inputs, wasMigrated } = sanitizeInputs({ basicFee: 170, adminChargePct: 25, tier1Pct: 10, tier2From: 50, freePatients: 5 });
    expect(wasMigrated).toBe(true);
    expect(inputs).toMatchObject({ basicFee: 170, adminChargePct: 50, tier2From: 21, freePatients: 0, feeScale: 1 });
  });
  it('keeps inputs saved under the new rules, within limits', () => {
    expect(sanitizeInputs({ ...B, adminChargePct: 75 })).toEqual({ inputs: { ...B, adminChargePct: 75 }, wasMigrated: false });
    expect(sanitizeInputs({ ...B, adminChargePct: 300 }).inputs.adminChargePct).toBe(100);
  });
});

describe('Actual results', () => {
  it('an empty month gives no warning, and a month on plan gives none either', () => {
    const plan = at(simulate(B), 12);
    expect(checkMonthlyWarnings(createEmptyActualMonth(12), plan, B)).toEqual([]);
    const actual = { ...createEmptyActualMonth(12), paidPatients: 25, marketingSpend: 3000, directNurses: 1, nurseAdSpend: 200, partnerNurses: 1, net: plan.net };
    expect(checkMonthlyWarnings(actual, plan, B)).toEqual([]);
    expect(calculateNurseCost(200, 1)).toBe(200);
  });
  it('warns when the month is much worse than plan', () => {
    const plan = at(simulate(B), 12);
    const keys = checkMonthlyWarnings({ ...createEmptyActualMonth(12), paidPatients: 15, net: plan.net - 5000 - Math.abs(plan.net) }, plan, B).map((w) => w.metricKey);
    expect(keys).toEqual(['paidPatients', 'net']);
  });
  it('shows losses with a minus sign and never shows a wrong number as RM0', () => {
    expect(formatRM(-5000)).toBe('\u2212RM5,000');
    expect(formatRM(NaN)).toBe('n/a');
  });
});
