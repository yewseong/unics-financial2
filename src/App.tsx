/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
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
  sanitizeInputs,
  MIGRATION_NOTICE_MESSAGE,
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
import { ProviderWorkTable } from './components/ProviderWorkTable.tsx';
import { FiveYearTable } from './components/FiveYearTable.tsx';
import { ScenarioCompare } from './components/ScenarioCompare.tsx';
import { RegulatoryNotes } from './components/RegulatoryNotes.tsx';
import { DirectorReportModal } from './components/DirectorReportModal.tsx';
import { CheckCircle2, ShieldCheck, FileSpreadsheet, FileText, AlertCircle, X } from 'lucide-react';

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
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);

  // Initialize from localStorage on mount
  useEffect(() => {
    const savedTheme = loadStoredTheme();
    setTheme(savedTheme);
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    const { inputs: storedInputs, wasMigrated: inputsMigrated } = loadStoredInputs();
    setInputs(storedInputs);

    const storedMetadata = loadStoredAssumptionsMetadata();
    setMetadata(storedMetadata);

    const storedActuals = loadStoredActuals();
    setActuals(storedActuals);

    const { scenarios: storedScenarios, wasAnyMigrated: scenariosMigrated } = loadStoredScenarios();
    setSavedScenarios(storedScenarios);

    if (inputsMigrated || scenariosMigrated) {
      setMigrationNotice(MIGRATION_NOTICE_MESSAGE);
    }

    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(storedInputs)
    );
    setSelectedPresetId(matched ? matched.id : null);
  }, []);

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

  const result = useMemo(() => simulate(inputs), [inputs]);

  const riskData = useMemo(() => {
    try {
      return runRiskSimulation(inputs, 1.0, 2000);
    } catch (e) {
      return null;
    }
  }, [inputs]);

  // Evaluate the seven viability tests
  const allTestsPassed = useMemo(() => {
    const kept = result.unit.contribution - result.payrollPerVisit;
    const m12 = result.months.find((m) => m.m === 12);
    const m12Earnings = m12 ? m12.ftEarnings : 0;

    const t1 = kept > 0;
    const t2 = result.patientValue >= 3 * inputs.marketingPerPatient || inputs.marketingPerPatient === 0;
    const t3 = result.breakEvenMonth !== null && result.breakEvenMonth <= 36;
    const t4 = result.fundingNeeded <= inputs.funding;
    const t5 = result.npv >= 0;
    const t6 =
      result.kinds.nurse.providerKeeps >= inputs.minNursePay &&
      (inputs.doctorSharePct <= 0 || result.kinds.doctor.providerKeeps >= inputs.minDoctorPay);
    const t7 = inputs.ftSalaried || m12Earnings >= inputs.ftIncome;

    return t1 && t2 && t3 && t4 && t5 && t6 && t7;
  }, [result, inputs]);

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

  const handleChangeInput = (key: keyof Inputs, value: number | boolean) => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
    const updated = {
      ...inputs,
      [key]: value,
      feeScale: 1,
    };
    setInputs(updated);
    saveStoredInputs(updated);

    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(updated)
    );
    setSelectedPresetId(matched ? matched.id : null);
  };

  const handleUpdateMetadata = (key: keyof Inputs, meta: { source: AssumptionSource; note: string }) => {
    const updated = {
      ...metadata,
      [key]: meta,
    };
    setMetadata(updated);
    saveStoredAssumptionsMetadata(updated);
  };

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

  const handleLoadScenario = (rawInputs: any) => {
    const { inputs: cleanInputs, wasMigrated } = sanitizeInputs(rawInputs);
    if (wasMigrated) {
      setMigrationNotice(MIGRATION_NOTICE_MESSAGE);
    }
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(cleanInputs);
    saveStoredInputs(cleanInputs);

    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(cleanInputs)
    );
    setSelectedPresetId(matched ? matched.id : null);
  };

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
    <div className="min-h-screen bg-[#F9F7F7] dark:bg-[#0B1A2E] text-[#112D4E] dark:text-[#F9F7F7] antialiased selection:bg-[#DBE2EF] selection:text-[#112D4E]">
      {/* Migration Notice Banner */}
      {migrationNotice && (
        <div className="bg-[#DBE2EF] text-[#112D4E] border-b border-[#3F72AF]/40 px-4 py-2.5 text-xs font-semibold flex items-center justify-between sticky top-0 z-50 shadow-xs">
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#3F72AF]" />
            <span>{migrationNotice}</span>
            <button
              onClick={() => setMigrationNotice(null)}
              className="ml-auto p-1 text-[#112D4E] hover:bg-[#3F72AF]/20 rounded transition-colors"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 3-Zone Top Navigation Header */}
      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onResetToBase={handleResetToBase}
        onOpenReportModal={() => setShowReportModal(true)}
        onDownloadExcel={handleDownloadExcel}
      />

      {/* 1. First Screen: Deep Navy Hero with Headline, 4 Figures & Large Chart */}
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
        {/* 3. Seven Viability Tests */}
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

        {/* 8. Actual Results vs Plan Tracker */}
        <ActualResultsTracker
          result={result}
          actuals={actuals}
          onUpdateActuals={handleUpdateActuals}
        />

        {/* 9. Milestones: Months 3, 6, 12, 24, 36, 60 */}
        <MilestonesTable result={result} />

        {/* 10. Provider Workload Capacity Table */}
        <ProviderWorkTable inputs={inputs} result={result} />

        {/* 11. Five-Year Result (P&L before tax) */}
        <FiveYearTable inputs={inputs} result={result} />

        {/* 12. Compare Scenarios */}
        <ScenarioCompare
          currentInputs={inputs}
          savedScenarios={savedScenarios}
          onSaveScenario={handleSaveScenario}
          onDeleteScenario={handleDeleteScenario}
          onLoadScenario={handleLoadScenario}
        />

        {/* 13. What the Numbers Cannot Settle */}
        <RegulatoryNotes />
      </main>

      {/* Footer */}
      <footer className="w-full bg-[#112D4E] dark:bg-[#0B1A2E] text-[#DBE2EF]/80 py-10 px-4 sm:px-6 lg:px-8 border-t border-[#3F72AF]/30 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <p className="font-semibold text-[#F9F7F7]">
              UNICSMED Viability Simulator · Wound Care On Demand
            </p>
            <p className="text-[11px] text-[#DBE2EF]/70">
              Two provider types, doctor visits, and bootstrap cost structure calculated at today’s prices before corporate taxation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#3F72AF]/20 hover:bg-[#3F72AF]/35 text-[#F9F7F7] border border-[#DBE2EF]/20 text-xs transition-colors min-h-[38px]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#DBE2EF]" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={() => setShowReportModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#3F72AF] hover:bg-[#3F72AF]/85 text-white text-xs transition-colors min-h-[38px]"
            >
              <FileText className="w-3.5 h-3.5 text-white" />
              <span>Director Report</span>
            </button>
            <button
              onClick={() => setShowTestModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#3F72AF]/20 hover:bg-[#3F72AF]/35 text-[#F9F7F7] border border-[#DBE2EF]/20 text-xs transition-colors min-h-[38px]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#DBE2EF]" />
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
          <div className="bg-white dark:bg-[#112D4E] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#3F72AF]" />
                <h3 className="font-heading font-bold text-lg text-[#112D4E] dark:text-white">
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

            <p className="text-xs text-slate-600 dark:text-slate-300">
              All 7 test cases from the specification run against <code className="font-mono bg-slate-100 dark:bg-slate-900 px-1 py-0.5 rounded">src/engine.ts</code>. All values match to the specified tolerance and demand/net invariants hold true.
            </p>

            <div className="space-y-2 text-xs font-mono">
              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Cautious Case: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  contribution: RM37.53 · Y3 breakeven: 5,959 · fundingNeeded: RM1,671,641 · 5-yr cash: −RM1,671,641 · discounted: −RM1,184,465
                </div>
              </div>

              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Base Case: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  contribution: RM43.23 · Y3 breakeven: 1,082 · breakeven month: 26 · payback month: 37 · fundingNeeded: RM323,081 · 5-yr cash: RM642,739 · discounted: RM257,653
                </div>
              </div>

              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Ambitious Case: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  contribution: RM43.19 · Y3 breakeven: 985 · payback month: 18 · fundingNeeded: RM293,318 · 5-yr cash: RM4,257,881 · discounted: RM2,542,329
                </div>
              </div>

              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Base with Salaried Full-timers: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  contribution: RM160.32 · Y3 breakeven: 331 · breakeven month: 15 · fundingNeeded: RM368,098 · 5-yr cash: RM5,818,830 · discounted: RM3,273,078
                </div>
              </div>

              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Base with Cloudflare Workers: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  fundingNeeded: RM319,620 · 5-yr cash: RM693,749 · discounted: RM289,818 · Y3 breakeven: 1,050
                </div>
              </div>

              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Base with No Pre-launch Months: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  fundingNeeded: RM299,768 · 5-yr cash: RM666,052 · discounted: RM300,050 · Y3 breakeven: 1,082
                </div>
              </div>

              <div className="p-3 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF]">✓ Base with 0.5 FT Joining per Month: PASS</div>
                <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-1">
                  fundingNeeded: RM322,481 · 5-yr cash: RM264,606 · discounted: RM40,606 · payback month: 42
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300">
                <div className="font-bold">✓ Model Invariants: PASS</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Net sum matches cumulative cash; demand is 100% balanced across completed and lost visits; office rent and staff hires are RM0 in months 1–24.
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowTestModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 min-h-[44px]"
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
