import type { Inputs } from '../engine.ts';

export type PageId = 'drivers' | 'price' | 'patients' | 'nurses' | 'partners' | 'payouts' | 'costs' | 'pnl' | 'cash' | 'verdict';

export const PAGE_INPUTS: Record<PageId, { visible: (keyof Inputs)[]; more: (keyof Inputs)[] }> = {
  drivers: {
    visible: [
      'bookingFee',
      'adminChargePct',
      'subscription',
      'visitsPerPatient',
      'maxPatients',
      'patientCost',
      'patientBudgetY1', // moves all five years together
      'teamY1', // moves all five years together
      'build',
    ],
    more: [],
  },
  price: {
    visible: ['bookingFee', 'adminChargePct', 'doctorChargePct', 'subscription', 'bookingFeeOnTop', 'basicFee', 'advancedFee', 'doctorFee'],
    more: ['specialistFee', 'assessmentFee', 'basicSharePct', 'advancedSharePct', 'doctorSharePct', 'consumables', 'boughtViaUnicsmedPct',
      'productMarginPct', 'shippingPct', 'lateCancelPct', 'gatewayPct', 'gatewayFlat', 'messaging', 'insurance', 'refundPct'],
  },
  patients: {
    visible: ['patientCost', 'patientBudgetY1', 'patientBudgetY2', 'patientBudgetY3', 'visitsPerPatient'],
    more: ['patientBudgetY4', 'patientBudgetY5', 'maxPatients', 'visitsPerMonth', 'officeHoursPct', 'freePatients', 'freeGrowthPct'],
  },
  nurses: {
    visible: ['ftPerDay', 'ftDays', 'ptPerDay', 'ptDays', 'docPerDay', 'docDays', 'nurseCost', 'nurseBudgetEarly', 'nurseBudgetLater'],
    more: ['ftSharePct', 'ftStart', 'ftLeavingPct', 'ptStart', 'ptLeavingPct', 'docStart', 'docJoining', 'docLeavingPct', 'doctorCost', 'onboardingCost'],
  },
  partners: {
    visible: ['commissionPerSubscriber', 'tier1Pay', 'tier2Pay', 'tier3Pay', 'tier1From', 'tier2From', 'tier3From', 'nursesPerPartner'],
    more: ['affiliates', 'partnersStart', 'partnersJoining', 'partnersLeavingPct', 'partnerDoctorPct'],
  },
  // Shortcuts to inputs that belong to Price and Partners
  payouts: {
    visible: ['bookingFee', 'adminChargePct', 'doctorChargePct', 'subscription', 'tier1Pay', 'tier2Pay', 'tier3Pay'],
    more: [],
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
  // Shortcuts to inputs that belong to other pages
  pnl: {
    visible: ['bookingFee', 'adminChargePct', 'subscription', 'visitsPerPatient', 'patientCost', 'build'],
    more: [],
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
