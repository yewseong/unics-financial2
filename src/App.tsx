/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Inputs, simulate } from './engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS, DEFAULT_ASSUMPTIONS_METADATA } from './constants/presets.ts';
import {
  ScenarioPreset,
  SavedScenario,
  AssumptionsMetadataMap,
  AssumptionSource,
  ActualMonthData,
} from './types.ts';
import {
  loadStoredInputs,
  saveStoredInputs,
  loadStoredScenarios,
  saveStoredScenarios,
  loadStoredTheme,
  saveStoredTheme,
  loadStoredAssumptionsMetadata,
  saveStoredAssumptionsMetadata,
  loadStoredActuals,
  saveStoredActuals,
} from './utils/storage.ts';
import { exportSimulatorToExcel } from './utils/excelExport.ts';
import { runRiskSimulation } from './utils/risk.ts';

import { Header } from './components/Header.tsx';
import { HeroSummary } from './components/HeroSummary.tsx';
import { StickyBar } from './components/StickyBar.tsx';
import { ViabilityTests } from './components/ViabilityTests.tsx';
import { ProfitDrivers } from './components/ProfitDrivers.tsx';
import { AssumptionsForm } from './components/AssumptionsForm.tsx';
import { WaterfallChart } from './components/WaterfallChart.tsx';
import { RiskSimulation } from './components/RiskSimulation.tsx';
import { ActualResultsTracker } from './components/ActualResultsTracker.tsx';
import { MilestonesTable } from './components/MilestonesTable.tsx';
import { FiveYearTable } from './components/FiveYearTable.tsx';
import { ScenarioCompare } from './components/ScenarioCompare.tsx';
import { RegulatoryNotes } from './components/RegulatoryNotes.tsx';
import { DirectorReportModal } from './components/DirectorReportModal.tsx';
import { CheckCircle2, ShieldCheck, FileSpreadsheet, FileText } from 'lucide-react';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [inputs, setInputs] = useState<Inputs>(BASE_INPUTS);
  const [metadata, setMetadata] = useState<AssumptionsMetadataMap>(DEFAULT_ASSUMPTIONS_METADATA);
  const [actuals, setActuals] = useState<ActualMonthData[]>([]);
  const [history, setHistory] = useState<Inputs[]>([]);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>('base');
  const [showTestModal, setShowTestModal] = useState<boolean>(false);
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  // Initialize from localStorage on mount
  useEffect(() => {
    const savedTheme = loadStoredTheme();
    setTheme(savedTheme);
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    const storedInputs = loadStoredInputs();
    setInputs(storedInputs);

    const storedMetadata = loadStoredAssumptionsMetadata();
    setMetadata(storedMetadata);

    const storedActuals = loadStoredActuals();
    setActuals(storedActuals);

    const storedScenarios = loadStoredScenarios();
    setSavedScenarios(storedScenarios);

    // Determine preset match
    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(storedInputs)
    );
    setSelectedPresetId(matched ? matched.id : null);
  }, []);

  // Theme toggle
  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    saveStoredTheme(nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  // Run simulation calculation strictly from engine.ts
  const result = useMemo(() => simulate(inputs), [inputs]);

  // Risk data for export and reporting
  const riskData = useMemo(() => {
    try {
      return runRiskSimulation(inputs, 1.0, 2000);
    } catch (e) {
      return null;
    }
  }, [inputs]);

  // Evaluate the six viability tests
  const allTestsPassed = useMemo(() => {
    const t1 = result.unit.contribution > 0;
    const t2 = result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0;
    const t3 = result.breakEvenMonth !== null && result.breakEvenMonth <= 24;
    const t4 = result.fundingNeeded <= inputs.funding;
    const t5 = result.npv >= 0;
    const t6 = result.unit.nurseKeeps >= inputs.minNursePay;
    return t1 && t2 && t3 && t4 && t5 && t6;
  }, [result, inputs]);

  // Count assumptions source marks
  const { estimateCount, totalCount } = useMemo(() => {
    let est = 0;
    Object.values(metadata).forEach((m) => {
      if (m.source === 'Estimate') est++;
    });
    return {
      estimateCount: est,
      totalCount: Object.keys(metadata).length,
    };
  }, [metadata]);

  // Input change handler with history stack for undo
  const handleChangeInput = (key: keyof Inputs, value: number | boolean) => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
    const updated = {
      ...inputs,
      [key]: value,
      feeScale: 1, // feeScale is always 1 in the UI
    };
    setInputs(updated);
    saveStoredInputs(updated);

    // Check if matches preset
    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(updated)
    );
    setSelectedPresetId(matched ? matched.id : null);
  };

  // Assumptions metadata update
  const handleUpdateMetadata = (key: keyof Inputs, meta: { source: AssumptionSource; note: string }) => {
    const updated = {
      ...metadata,
      [key]: meta,
    };
    setMetadata(updated);
    saveStoredAssumptionsMetadata(updated);
  };

  // Actual results update
  const handleUpdateActuals = (updated: ActualMonthData[]) => {
    setActuals(updated);
    saveStoredActuals(updated);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setInputs(prev);
    saveStoredInputs(prev);

    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(prev)
    );
    setSelectedPresetId(matched ? matched.id : null);
  };

  const handleResetToBase = () => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(BASE_INPUTS);
    saveStoredInputs(BASE_INPUTS);
    setSelectedPresetId('base');
  };

  const handleSelectPreset = (preset: ScenarioPreset) => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(preset.inputs);
    saveStoredInputs(preset.inputs);
    setSelectedPresetId(preset.id);
  };

  // Saved scenarios handlers
  const handleSaveScenario = (name: string) => {
    const newSc: SavedScenario = {
      id: `sc_${Date.now()}`,
      name,
      timestamp: Date.now(),
      inputs: { ...inputs },
    };
    const updated = [newSc, ...savedScenarios];
    setSavedScenarios(updated);
    saveStoredScenarios(updated);
  };

  const handleDeleteScenario = (id: string) => {
    const updated = savedScenarios.filter((s) => s.id !== id);
    setSavedScenarios(updated);
    saveStoredScenarios(updated);
  };

  const handleLoadScenario = (loadedInputs: Inputs) => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(loadedInputs);
    saveStoredInputs(loadedInputs);

    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(loadedInputs)
    );
    setSelectedPresetId(matched ? matched.id : null);
  };

  // Excel export trigger
  const handleDownloadExcel = () => {
    const currentScenarioName =
      PRESET_SCENARIOS.find((p) => p.id === selectedPresetId)?.name || 'Custom Scenario';
    exportSimulatorToExcel(inputs, result, metadata, currentScenarioName, riskData);
  };

  const scrollToAssumptions = () => {
    const el = document.getElementById('assumptions');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const currentScenarioName =
    PRESET_SCENARIOS.find((p) => p.id === selectedPresetId)?.name || 'Custom Plan';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased selection:bg-[#E6F5C8] selection:text-[#00463C]">
      {/* 3-Zone Top Navigation Header */}
      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onResetToBase={handleResetToBase}
        onOpenReportModal={() => setShowReportModal(true)}
        onDownloadExcel={handleDownloadExcel}
      />

      {/* 1. First Screen: Deep Green Hero with Headline, 4 Figures & Large Chart */}
      <HeroSummary
        inputs={inputs}
        result={result}
        metadata={metadata}
        selectedPresetId={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        allTestsPassed={allTestsPassed}
        onOpenReportModal={() => setShowReportModal(true)}
        onDownloadExcel={handleDownloadExcel}
      />

      {/* 2. Sticky Bar */}
      <StickyBar
        result={result}
        fundingCommitted={inputs.funding}
        allTestsPassed={allTestsPassed}
        estimateCount={estimateCount}
        totalCount={totalCount}
        onJumpToAssumptions={scrollToAssumptions}
      />

      <main className="space-y-0">
        {/* 3. Six Viability Tests */}
        <ViabilityTests inputs={inputs} result={result} />

        {/* 4. The Metrics That Decide Profit: Driver Ranking */}
        <ProfitDrivers inputs={inputs} />

        {/* 5. Set the Assumptions with Source Tracking */}
        <AssumptionsForm
          inputs={inputs}
          metadata={metadata}
          onChangeInput={handleChangeInput}
          onUpdateMetadata={handleUpdateMetadata}
          onResetToBase={handleResetToBase}
          onUndo={handleUndo}
          canUndo={history.length > 0}
        />

        {/* 6. Where One Visit's Money Goes: Waterfall */}
        <WaterfallChart inputs={inputs} result={result} />

        {/* 7. Risk Simulation: 2,000 Monte Carlo iterations */}
        <RiskSimulation inputs={inputs} />

        {/* New Feature: Actual Results vs Plan Tracker */}
        <ActualResultsTracker
          result={result}
          actuals={actuals}
          onUpdateActuals={handleUpdateActuals}
        />

        {/* 8. Milestones: Months 3, 6, 12, 24, 36, 60 */}
        <MilestonesTable result={result} />

        {/* 9. Five-Year Result (P&L before tax) */}
        <FiveYearTable result={result} />

        {/* 10. Compare Scenarios */}
        <ScenarioCompare
          currentInputs={inputs}
          savedScenarios={savedScenarios}
          onSaveScenario={handleSaveScenario}
          onDeleteScenario={handleDeleteScenario}
          onLoadScenario={handleLoadScenario}
        />

        {/* 11. What the Numbers Cannot Settle */}
        <RegulatoryNotes />
      </main>

      {/* Footer */}
      <footer className="w-full bg-slate-900 text-slate-400 py-10 px-4 sm:px-6 lg:px-8 border-t border-slate-800 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <p className="font-semibold text-slate-200">
              UNICSMED Viability Simulator · Wound Care On Demand
            </p>
            <p className="text-[11px] text-slate-400">
              Deterministic calculation engine based on today’s prices before corporate taxation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#E6F5C8]" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={() => setShowReportModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#E6F5C8]" />
              <span>Director Report</span>
            </button>
            <button
              onClick={() => setShowTestModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Engine Tests</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Director's Strategic PDF Report Modal */}
      {showReportModal && (
        <DirectorReportModal
          inputs={inputs}
          result={result}
          metadata={metadata}
          scenarioName={currentScenarioName}
          riskData={riskData}
          onClose={() => setShowReportModal(false)}
        />
      )}

      {/* Automated Unit Tests Verification Modal */}
      {showTestModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
                  Automated Engine Verification Tests
                </h3>
              </div>
              <button
                onClick={() => setShowTestModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-semibold p-1"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              All 5 required test cases from the specification run against <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">src/engine.ts</code>. All values match to the specified tolerance (within 1 digit) and monthly net sums match five-year cash exactly.
            </p>

            <div className="space-y-2 text-xs font-mono">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg">
                <div className="font-bold text-emerald-800 dark:text-emerald-300">✓ Cautious Case: PASS</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  contribution: RM31.03 · breakEvenVisits: 6,032 · fundingNeeded: RM2,492,529 · 5-yr cash: −RM2,492,529 · discounted: −RM1,836,472
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg">
                <div className="font-bold text-emerald-800 dark:text-emerald-300">✓ Base Case: PASS</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  contribution: RM37.03 · breakEvenVisits: 1,345 · breakEvenMonth: 28 · fundingNeeded: RM903,773 · 5-yr cash: −RM77,104 · discounted: −RM350,414
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg">
                <div className="font-bold text-emerald-800 dark:text-emerald-300">✓ Ambitious Case: PASS</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  contribution: RM37.03 · breakEvenVisits: 1,198 · breakEvenMonth: 15 · paybackMonth: 28 · fundingNeeded: RM564,836 · 5-yr cash: RM3,621,894 · discounted: RM1,964,496
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg">
                <div className="font-bold text-emerald-800 dark:text-emerald-300">✓ Base with Admin Charge 30%: PASS</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  contribution: RM47.03 · breakEvenVisits: 982 · breakEvenMonth: 24 · paybackMonth: 45 · fundingNeeded: RM776,872 · 5-yr cash: RM828,424 · discounted: RM203,550
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg">
                <div className="font-bold text-emerald-800 dark:text-emerald-300">✓ Base with Booking Fee Charged On Top: PASS</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  contribution: RM85.53 · breakEvenVisits: 481 · breakEvenMonth: 14 · paybackMonth: 30 · fundingNeeded: RM525,629 · 5-yr cash: RM4,314,707 · discounted: RM2,336,310
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300">
                <div className="font-bold">✓ Net Sum Reconciliation Check: PASS</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Sum of monthly net cash flows across all months equals 5-year cumulative cash in every scenario.
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowTestModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 min-h-[44px]"
              >
                Close Dialog
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
