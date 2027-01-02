import React from 'react';
import { Inputs, simulate } from '../engine.ts';
import { SimulationResult } from '../types.ts';
import { formatRM } from '../utils/format.ts';
import { Users, TrendingUp, Award, GitCompare, AlertCircle } from 'lucide-react';

interface RecruitmentTabProps {
  inputs: Inputs;
  result: SimulationResult;
}

export const RecruitmentTab: React.FC<RecruitmentTabProps> = ({ inputs, result }) => {
  // --- Part 1: How much to spend on finding patients sensitivity ---
  const multipliers = [0.5, 1.0, 1.5, 2.0, 3.0];
  const patientSpendScenarios = multipliers.map((mul) => {
    const perturbed: Inputs = {
      ...inputs,
      patientBudgetY1: inputs.patientBudgetY1 * mul,
      patientBudgetY2: inputs.patientBudgetY2 * mul,
      patientBudgetY3: inputs.patientBudgetY3 * mul,
      patientBudgetY4: inputs.patientBudgetY4 * mul,
      patientBudgetY5: inputs.patientBudgetY5 * mul,
    };
    const sim = simulate(perturbed);
    return {
      multiplier: mul,
      label: mul === 1.0 ? '1.0× (Current)' : `${mul}×`,
      y1Budget: inputs.patientBudgetY1 * mul,
      y5Budget: inputs.patientBudgetY5 * mul,
      fiveYearCash: sim.fiveYearCash,
      lostPct: sim.lostPct,
    };
  });

  const maxCashInScenarios = Math.max(...patientSpendScenarios.map((s) => Math.max(0, s.fiveYearCash)), 1);

  // --- Part 2: What partners earn ---
  const commissionBaseName =
    inputs.commissionBase === 1
      ? 'Visit Fee'
      : inputs.commissionBase === 2
      ? "UNICSMED's Admin Charge"
      : 'Booking Fee';

  const feeBase =
    [inputs.bookingFee, result.kinds.nurse.fee, result.kinds.nurse.commission][inputs.commissionBase] ??
    inputs.bookingFee;

  const bronzeStartBookings = 1;
  const bronzeHalfSilver = inputs.tier2From / 2;
  const bronzeCommPerBooking = (feeBase * inputs.tier1Pct) / 100;
  const bronzeMonthlyEarnings = bronzeHalfSilver * bronzeCommPerBooking;

  const silverCommPerBooking = (feeBase * inputs.tier2Pct) / 100;
  const silverMonthlyEarnings = inputs.tier2From * silverCommPerBooking;

  const goldCommPerBooking = (feeBase * inputs.tier3Pct) / 100;
  const goldMonthlyEarnings = inputs.tier3From * goldCommPerBooking;

  // --- Part 3: Partners against direct recruitment ---
  const simWithPartners = inputs.affiliates ? result : simulate({ ...inputs, affiliates: true });
  const simWithoutPartners = !inputs.affiliates ? result : simulate({ ...inputs, affiliates: false });

  const totalAffiliate = simWithPartners.months.reduce((acc, m) => acc + m.affiliate, 0);
  const sumActivePartnerNurses = simWithPartners.months.reduce((acc, m) => acc + m.activePartnerNurses, 0);
  const ftShare = inputs.ftSharePct / 100;
  const avgLeavingRate = (inputs.ftLeavingPct / 100) * ftShare + (inputs.ptLeavingPct / 100) * (1 - ftShare);
  const avgCommissionCostPerNurse =
    sumActivePartnerNurses > 0 && avgLeavingRate > 0
      ? totalAffiliate / sumActivePartnerNurses / avgLeavingRate
      : 0;

  // --- Part 4: Monthly recruitment snapshot ---
  const targetMonths = [3, 6, 12, 24, 36, 60];
  const monthlySnapshots = targetMonths.map((mNum) => {
    const row = result.months.find((m) => m.m === mNum) || {
      m: mNum,
      paidPatients: 0,
      freePatients: 0,
      patientMarketing: 0,
      newNurses: 0,
      partnerNurses: 0,
      partners: 0,
      affiliate: 0,
    };
    return row;
  });

  return (
    <div className="space-y-10 py-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Intro Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Users className="w-6 h-6 text-[#3F72AF] dark:text-[#7FA8D9]" />
          Recruitment & Partner Programme
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
          Detailed analysis of patient marketing spend scaling, nurse direct recruitment economics, and the tiered affiliate partner programme.
        </p>
      </div>

      {/* Part 1: Patient spend sensitivity */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              1. How Much to Spend on Finding Patients
            </h3>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
              Impact of scaling patient marketing budgets (0.5× to 3.0×) across all 5 years on cash flow and demand fulfillment.
            </p>
          </div>
          <div className="flex items-start gap-2 bg-[#DBE2EF]/40 dark:bg-slate-800/80 px-3.5 py-2.5 rounded-lg border border-[#3F72AF]/20 max-w-md text-[13px] text-slate-600 dark:text-slate-300">
            <AlertCircle className="w-4 h-4 text-[#3F72AF] dark:text-[#7FA8D9] shrink-0 mt-0.5" />
            <span>
              <strong>Diminishing Returns:</strong> Note that cost per conversion usually rises as spending grows due to audience saturation and competitive ad auction bidding.
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {patientSpendScenarios.map((sc) => {
            const isPositive = sc.fiveYearCash >= 0;
            const barWidth = Math.min(100, Math.max(4, (Math.abs(sc.fiveYearCash) / maxCashInScenarios) * 100));
            const isCurrent = sc.multiplier === 1.0;

            return (
              <div
                key={sc.multiplier}
                className={`p-4 rounded-xl border transition-all ${
                  isCurrent
                    ? 'border-[#3F72AF] bg-[#DBE2EF]/20 dark:bg-[#112D4E]/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-3">
                    <span className="font-heading font-bold text-sm text-slate-900 dark:text-slate-100 min-w-28">
                      {sc.label}
                    </span>
                    <span className="text-[13px] text-slate-500 dark:text-slate-400">
                      Y1: <strong className="text-slate-700 dark:text-slate-200">{formatRM(sc.y1Budget)}/mo</strong> · Y5: <strong className="text-slate-700 dark:text-slate-200">{formatRM(sc.y5Budget)}/mo</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-[13px] font-mono">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        sc.lostPct <= 5
                          ? 'bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#DBE2EF]'
                          : 'bg-rose-100 dark:bg-rose-950/60 text-[#B3341F] dark:text-[#FF8B78]'
                      }`}
                    >
                      {sc.lostPct.toFixed(1)}% visits lost
                    </span>
                    <span className={`text-sm font-bold ${isPositive ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}`}>
                      {formatRM(sc.fiveYearCash)}
                    </span>
                  </div>
                </div>

                {/* Progress Visual */}
                <div className="w-full bg-slate-200 dark:bg-slate-700/60 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isPositive ? 'bg-[#3F72AF] dark:bg-[#7FA8D9]' : 'bg-[#FF6F59]'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Part 2: What partners earn */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
              2. What Partners Earn
            </h3>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
              Affiliate earnings per tier calculated on <strong>{commissionBaseName}</strong> ({formatRM(feeBase)} base).
            </p>
          </div>
          <span className="text-[13px] font-semibold px-2.5 py-1 rounded bg-[#DBE2EF] dark:bg-[#112D4E] text-[#112D4E] dark:text-[#DBE2EF]">
            {inputs.affiliates ? 'Partner Programme Active' : 'Partner Programme Off'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                <th className="py-3 px-4 font-semibold">Tier Level</th>
                <th className="py-3 px-4 font-semibold">Starting Bookings</th>
                <th className="py-3 px-4 font-semibold">Commission Rate</th>
                <th className="py-3 px-4 font-semibold">Commission / Booking</th>
                <th className="py-3 px-4 font-semibold text-right">Partner Monthly Earnings at Start</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="py-3 px-4 font-sans font-bold text-amber-700 dark:text-amber-400">
                  Bronze
                </td>
                <td className="py-3 px-4 font-sans text-slate-600 dark:text-slate-300">
                  From {bronzeStartBookings}st booking
                </td>
                <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                  {inputs.tier1Pct}%
                </td>
                <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                  {formatRM(bronzeCommPerBooking)}
                </td>
                <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-slate-100">
                  {formatRM(bronzeMonthlyEarnings)}{' '}
                  <span className="text-[13px] font-sans font-normal text-slate-400">
                    (at {bronzeHalfSilver} bookings)
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="py-3 px-4 font-sans font-bold text-slate-600 dark:text-slate-300">
                  Silver
                </td>
                <td className="py-3 px-4 font-sans text-slate-600 dark:text-slate-300">
                  {inputs.tier2From} bookings / month
                </td>
                <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                  {inputs.tier2Pct}%
                </td>
                <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                  {formatRM(silverCommPerBooking)}
                </td>
                <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-slate-100">
                  {formatRM(silverMonthlyEarnings)}{' '}
                  <span className="text-[13px] font-sans font-normal text-slate-400">
                    (at {inputs.tier2From} bookings)
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="py-3 px-4 font-sans font-bold text-amber-500 dark:text-amber-300">
                  Gold
                </td>
                <td className="py-3 px-4 font-sans text-slate-600 dark:text-slate-300">
                  {inputs.tier3From} bookings / month
                </td>
                <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                  {inputs.tier3Pct}%
                </td>
                <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                  {formatRM(goldCommPerBooking)}
                </td>
                <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-slate-100">
                  {formatRM(goldMonthlyEarnings)}{' '}
                  <span className="text-[13px] font-sans font-normal text-slate-400">
                    (at {inputs.tier3From} bookings)
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Part 3: Partners vs direct recruitment */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <div className="mb-5">
          <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
            3. Partners Against Direct Recruitment
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Comparing long-term cash flow, lost visits, and cost to find new nurses between direct hiring and affiliate recruitment.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Comparison Cards */}
          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-[#3F72AF]/40 bg-[#DBE2EF]/20 dark:bg-[#112D4E]/20">
              <div className="flex justify-between items-center mb-1">
                <span className="font-heading font-bold text-sm text-slate-900 dark:text-slate-100">
                  With Affiliate Partners (On)
                </span>
                <span className="text-[13px] font-mono font-semibold text-[#3F72AF] dark:text-[#7FA8D9]">
                  {simWithPartners.lostPct.toFixed(1)}% lost
                </span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-[13px] text-slate-500 dark:text-slate-400">Five-Year Net Cash:</span>
                <span className={`text-base font-bold font-mono ${simWithPartners.fiveYearCash >= 0 ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}`}>
                  {formatRM(simWithPartners.fiveYearCash)}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <div className="flex justify-between items-center mb-1">
                <span className="font-heading font-bold text-sm text-slate-900 dark:text-slate-100">
                  Without Affiliate Partners (Off)
                </span>
                <span className="text-[13px] font-mono font-semibold text-slate-600 dark:text-slate-400">
                  {simWithoutPartners.lostPct.toFixed(1)}% lost
                </span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-[13px] text-slate-500 dark:text-slate-400">Five-Year Net Cash:</span>
                <span className={`text-base font-bold font-mono ${simWithoutPartners.fiveYearCash >= 0 ? 'text-[#3F72AF] dark:text-[#7FA8D9]' : 'text-[#B3341F] dark:text-[#FF8B78]'}`}>
                  {formatRM(simWithoutPartners.fiveYearCash)}
                </span>
              </div>
            </div>
          </div>

          {/* Cost Per Nurse Comparison */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div>
              <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Cost per New Nurse
              </span>
              <div className="grid grid-cols-2 gap-4 mt-3">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-[13px] text-slate-500 block">Direct Recruitment</span>
                  <span className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 block">
                    {formatRM(inputs.nurseCost)}
                  </span>
                  <span className="text-[13px] text-slate-400 mt-0.5 block">Upfront ad spend</span>
                </div>

                <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-[13px] text-slate-500 block">Partner Nurse (Stay Cost)</span>
                  <span className="text-base font-bold font-mono text-[#3F72AF] dark:text-[#7FA8D9] mt-1 block">
                    {formatRM(avgCommissionCostPerNurse)}
                  </span>
                  <span className="text-[13px] text-slate-400 mt-0.5 block">Total commissions over tenure</span>
                </div>
              </div>
            </div>

            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">
              Direct recruitment costs <strong>{formatRM(inputs.nurseCost)}</strong> cash immediately per nurse. A partner nurse costs <strong>{formatRM(avgCommissionCostPerNurse)}</strong> in trailing commission over their average stay, but requires zero upfront advertising cash.
            </p>
          </div>
        </div>
      </section>

      {/* Part 4: Monthly recruitment snapshot */}
      <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <div className="mb-5">
          <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#3F72AF] dark:text-[#7FA8D9]" />
            4. Monthly Recruitment Snapshot
          </h3>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Key milestones tracking patient inflows, direct nurse intake, and partner growth over time.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                <th className="py-3 px-3 font-semibold">Milestone</th>
                <th className="py-3 px-3 font-semibold">Paid Patients</th>
                <th className="py-3 px-3 font-semibold">Unpaid Patients</th>
                <th className="py-3 px-3 font-semibold">Marketing Spend</th>
                <th className="py-3 px-3 font-semibold">New Nurses</th>
                <th className="py-3 px-3 font-semibold">Partner Nurses</th>
                <th className="py-3 px-3 font-semibold">Active Partners</th>
                <th className="py-3 px-3 font-semibold text-right">Partner Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {monthlySnapshots.map((row) => (
                <tr key={row.m} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-3 font-sans font-bold text-[#3F72AF] dark:text-[#7FA8D9]">
                    Month {row.m}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {Math.round(row.paidPatients)}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {Math.round(row.freePatients)}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {formatRM(row.patientMarketing)}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {row.newNurses.toFixed(1)}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {row.partnerNurses.toFixed(1)}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {row.partners.toFixed(1)}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                    {formatRM(row.affiliate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
