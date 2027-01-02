import { ActualMonthData, Month, Inputs } from '../types.ts';
import { formatRM } from './format.ts';

/**
 * Creates an empty actual month with all numeric values set to null.
 * Prompt 9 Item 4: Start every box empty, show the plan beside it as a hint only.
 */
export function createEmptyActualMonth(month: number): ActualMonthData {
  return {
    month,
    ft: null,
    pt: null,
    doctors: null,
    marketingSpend: null,
    paidPatients: null,
    directNurses: null,
    nurseAdSpend: null,
    onboardingAndDoctorSpend: null,
    partnerNurses: null,
    commissionPaid: null,
    visits: null,
    net: null,
  };
}

/**
 * Parses user input into a number or null if empty/invalid.
 * Handles negative numbers like -5000 and decimal increments.
 */
export function parseNumberInput(
  raw: string,
  allowNegative: boolean = false,
  isDecimal: boolean = false
): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || isNaN(Number(trimmed))) {
    return null;
  }
  let parsed = isDecimal ? parseFloat(trimmed) : parseInt(trimmed, 10);
  if (isNaN(parsed)) return null;
  if (!allowNegative && parsed < 0) parsed = 0;
  return parsed;
}

/**
 * Prompt 9 Item 5:
 * Actual cost per nurse divides ONLY "Spend on finding nurses" by nurses recruited directly.
 * When on plan (e.g. RM200 spend / 1 nurse), returns exactly RM200.
 */
export function calculateNurseCost(
  nurseAdSpend: number | null | undefined,
  directNurses: number | null | undefined
): number | null {
  if (nurseAdSpend === null || nurseAdSpend === undefined || directNurses === null || directNurses === undefined) {
    return null;
  }
  if (directNurses <= 0) return null;
  return nurseAdSpend / directNurses;
}

/**
 * Calculates cost per new patient: marketing spend divided by paid patients.
 */
export function calculatePatientCost(
  marketingSpend: number | null | undefined,
  paidPatients: number | null | undefined
): number | null {
  if (marketingSpend === null || marketingSpend === undefined || paidPatients === null || paidPatients === undefined) {
    return null;
  }
  if (paidPatients <= 0) return null;
  return marketingSpend / paidPatients;
}

export type MetricWarning = {
  metricKey: string;
  label: string;
  actual: number;
  plan: number;
  thresholdDescription: string;
};

/**
 * Prompt 9 Item 6:
 * Warns for each metric separately when it is more than 20% worse than plan.
 * For the monthly result, uses 20% of the plan's absolute value, not 20% of income.
 * Leaves empty (null) boxes out of warnings.
 */
export function checkMonthlyWarnings(
  actual: ActualMonthData,
  plan: Month,
  inputs: Inputs
): MetricWarning[] {
  const warnings: MetricWarning[] = [];

  // 1. Paid Patients (lower is worse)
  if (actual.paidPatients !== null && plan.paidPatients > 0) {
    if (actual.paidPatients < plan.paidPatients * 0.8) {
      warnings.push({
        metricKey: 'paidPatients',
        label: 'Paid Patients',
        actual: actual.paidPatients,
        plan: plan.paidPatients,
        thresholdDescription: `>20% below plan (${Math.round(plan.paidPatients)})`,
      });
    }
  }

  // 2. Completed Visits (lower is worse)
  if (actual.visits !== null && plan.visits > 0) {
    if (actual.visits < plan.visits * 0.8) {
      warnings.push({
        metricKey: 'visits',
        label: 'Completed Visits',
        actual: actual.visits,
        plan: plan.visits,
        thresholdDescription: `>20% below plan (${Math.round(plan.visits)})`,
      });
    }
  }

  // 3. Cost per new patient (higher is worse)
  const patientCost = calculatePatientCost(actual.marketingSpend, actual.paidPatients);
  if (patientCost !== null && inputs.patientCost > 0) {
    if (patientCost > inputs.patientCost * 1.2) {
      warnings.push({
        metricKey: 'patientCost',
        label: 'Cost per New Patient',
        actual: patientCost,
        plan: inputs.patientCost,
        thresholdDescription: `>20% above plan (RM${inputs.patientCost})`,
      });
    }
  }

  // 4. Cost per new nurse (higher is worse)
  const effectiveNurseAdSpend = actual.nurseAdSpend ?? actual.recruitmentSpend ?? null;
  const nurseCost = calculateNurseCost(effectiveNurseAdSpend, actual.directNurses);
  if (nurseCost !== null && inputs.nurseCost > 0) {
    if (nurseCost > inputs.nurseCost * 1.2) {
      warnings.push({
        metricKey: 'nurseCost',
        label: 'Cost per New Nurse',
        actual: nurseCost,
        plan: inputs.nurseCost,
        thresholdDescription: `>20% above plan (RM${inputs.nurseCost})`,
      });
    }
  }

  // 5. Direct Nurses (lower is worse)
  const directPlan = Math.max(0, plan.newNurses - plan.partnerNurses);
  if (actual.directNurses !== null && directPlan > 0) {
    if (actual.directNurses < directPlan * 0.8 && (directPlan - actual.directNurses) >= 1.0) {
      warnings.push({
        metricKey: 'directNurses',
        label: 'Direct Nurses',
        actual: actual.directNurses,
        plan: directPlan,
        thresholdDescription: `>20% below plan and >=1 nurse (${directPlan.toFixed(1)})`,
      });
    }
  }

  // 6. Partner Nurses (lower is worse)
  if (actual.partnerNurses !== null && plan.partnerNurses > 0) {
    if (actual.partnerNurses < plan.partnerNurses * 0.8 && (plan.partnerNurses - actual.partnerNurses) >= 1.0) {
      warnings.push({
        metricKey: 'partnerNurses',
        label: 'Partner Nurses',
        actual: actual.partnerNurses,
        plan: plan.partnerNurses,
        thresholdDescription: `>20% below plan and >=1 nurse (${plan.partnerNurses.toFixed(1)})`,
      });
    }
  }

  // 7. Monthly Result (Net) - Prompt 9 Item 6: "For the monthly result, use 20% of the plan's absolute value, not 20% of income."
  if (actual.net !== null) {
    const planNet = plan.net;
    const tolerance = 0.20 * Math.abs(planNet);
    if (actual.net < planNet - tolerance) {
      warnings.push({
        metricKey: 'net',
        label: 'Monthly Net Result',
        actual: actual.net,
        plan: planNet,
        thresholdDescription: `>20% worse than plan (${formatRM(planNet)})`,
      });
    }
  }

  return warnings;
}
