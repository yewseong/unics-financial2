import type { Inputs } from '../engine.ts';

export type PageId = 'drivers' | 'price' | 'patients' | 'nurses' | 'costs' | 'cash' | 'verdict';

export const PAGE_INPUTS: Record<PageId, { visible: (keyof Inputs)[]; more: (keyof Inputs)[] }> = {
  drivers: {
    visible: [
      'visitsPerPatient',
      'basicFee', // represented as visit fees % scale
      'adminChargePct',
      'freePatients', // unpaid new patients month 1 / 12
      'maxPatients',
      'patientCost',
      'patientBudgetY1', // patient marketing budget average %
      'teamY1', // core team pay average %
      'build',
    ],
    more: [],
  },
  price: {
    visible: ['basicFee', 'advancedFee', 'bookingFee', 'adminChargePct', 'boughtViaUnicsmedPct'],
    more: [
      'specialistFee',
      'assessmentFee',
      'basicSharePct',
      'advancedSharePct',
      'bookingFeeOnTop',
      'chargeOnConsumables',
      'doctorFee',
      'doctorChargePct',
      'doctorSharePct',
      'consumables',
      'productMarginPct',
      'shippingPct',
      'lateCancelPct',
      'gatewayPct',
      'gatewayFlat',
      'messaging',
      'insurance',
      'refundPct',
      'feeScale',
    ],
  },
  patients: {
    visible: ['patientCost', 'patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'freePatients', 'visitsPerPatient'],
    more: ['patientBudgetY4', 'patientBudgetY5', 'freeGrowthPct', 'maxPatients', 'visitsPerMonth', 'officeHoursPct'],
  },
  nurses: {
    visible: ['nurseCost', 'nurseBudgetEarly', 'nurseBudgetLater', 'nursesPerPartner', 'tier1Pct', 'tier2Pct', 'tier3Pct'],
    more: [
      'affiliates',
      'commissionBase',
      'tier2From',
      'tier3From',
      'partnersStart',
      'partnersJoining',
      'partnersLeavingPct',
      'ftSalaried',
      'ftStart',
      'ftSharePct',
      'ftVisits',
      'ftLeavingPct',
      'travelPay',
      'ptStart',
      'ptVisits',
      'ptLeavingPct',
      'docStart',
      'docJoining',
      'docVisits',
      'docLeavingPct',
      'doctorCost',
      'onboardingCost',
    ],
  },
  costs: {
    visible: ['teamY1', 'teamY2', 'teamY3', 'officeStartMonth', 'officeRent', 'visitsPerHire'],
    more: [
      'teamY4',
      'teamY5',
      'employerPct',
      'hirePay',
      'firstHireMonth',
      'officeSetup',
      'otherRunning',
      'penTest',
      'useCloudflare',
      'otherSoftwareUsd',
      'mbPerVisit',
      'usdRate',
    ],
  },
  cash: {
    visible: ['funding', 'build', 'legal', 'preLaunchMonths'],
    more: [],
  },
  verdict: {
    visible: ['requiredReturnPct', 'minNursePay', 'minDoctorPay', 'ftIncome'],
    more: [],
  },
};
