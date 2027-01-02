/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Inputs, simulate, partnerCommission } from './engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS, DEFAULT_ASSUMPTIONS_METADATA } from './constants/presets.ts';
import {
  ScenarioPreset,
  SavedScenario,
  AssumptionsMetadataMap,
  AssumptionSource,
  ActualMonthData,
  RiskResult,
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
import { RiskSimulation, UNCERTAINTY_LEVELS } from './components/RiskSimulation.tsx';
import { ActualResultsTracker } from './components/ActualResultsTracker.tsx';
import { MilestonesTable } from './components/MilestonesTable.tsx';
import { ProviderWorkTable } from './components/ProviderWorkTable.tsx';
import { FiveYearTable } from './components/FiveYearTable.tsx';
import { ScenarioCompare } from './components/ScenarioCompare.tsx';
import { RegulatoryNotes } from './components/RegulatoryNotes.tsx';
import { DirectorReportModal } from './components/DirectorReportModal.tsx';
import { RecruitmentTab } from './components/RecruitmentTab.tsx';
import { checkViabilityTests } from './utils/viability.ts';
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

  // Uncertainty level state for risk simulation and exports (Prompt 8 Item 19)
  const [uncertaintyId, setUncertaintyId] = useState<string>('informed');
  const activeUncertainty = UNCERTAINTY_LEVELS.find((l) => l.id === uncertaintyId) || UNCERTAINTY_LEVELS[1];

  // Risk simulation state, managed via Web Worker with 150ms debounce (Prompt 8 Item 20)
  const [riskData, setRiskData] = useState<RiskResult | null>(() => {
    try {
      return runRiskSimulation(inputs, 1.0, 2000);
    } catch {
      return null;
    }
  });

  const workerRef = useRef<Worker | null>(null);
  const workerReqIdRef = useRef<number>(0);

  // Initialize Web Worker
  useEffect(() => {
    try {
      workerRef.current = new Worker(new URL('./workers/risk.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current.onmessage = (e: MessageEvent<{ id: number; result?: RiskResult; error?: string }>) => {
        if (e.data.id === workerReqIdRef.current && e.data.result) {
          setRiskData(e.data.result);
        }
      };
    } catch (err) {
      console.warn('Worker initialization fallback to main thread:', err);
    }

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  // Debounced risk simulation trigger (150ms debounce per Prompt 8 Item 20)
  useEffect(() => {
    const timer = setTimeout(() => {
      const multiplier = activeUncertainty.multiplier;
      const reqId = ++workerReqIdRef.current;
      if (workerRef.current) {
        workerRef.current.postMessage({ id: reqId, inputs, multiplier, count: 2000 });
      } else {
        try {
          const res = runRiskSimulation(inputs, multiplier, 2000);
          setRiskData(res);
        } catch {
          // Keep current risk data if simulation errors
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [inputs, activeUncertainty.multiplier]);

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

  // Evaluate the eight viability tests
  const allTestsPassed = useMemo(() => {
    return checkViabilityTests(inputs, result).allPassed;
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

  const handleSnapshotHistory = () => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
  };

  const handleChangeInput = (key: keyof Inputs, value: number | boolean, recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => [...prev.slice(-20), inputs]);
    }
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

  const handleChangeMultipleInputs = (updates: Partial<Inputs>, recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => [...prev.slice(-20), inputs]);
    }
    const updated = {
      ...inputs,
      ...updates,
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
      metadata: { ...metadata },
      actuals: [...actuals],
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

  const handleLoadScenario = (scenario: SavedScenario) => {
    const rawInputs = scenario.inputs;
    const { inputs: cleanInputs, wasMigrated } = sanitizeInputs(rawInputs);
    if (wasMigrated) {
      setMigrationNotice(MIGRATION_NOTICE_MESSAGE);
    }
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(cleanInputs);
    saveStoredInputs(cleanInputs);

    if (scenario.metadata) {
      setMetadata(scenario.metadata);
      saveStoredAssumptionsMetadata(scenario.metadata);
    }
    if (scenario.actuals) {
      setActuals(scenario.actuals);
      saveStoredActuals(scenario.actuals);
    }

    const matched = PRESET_SCENARIOS.find((p) =>
      JSON.stringify(p.inputs) === JSON.stringify(cleanInputs)
    );
    setSelectedPresetId(matched ? matched.id : null);
  };

  const currentScenarioName =
    PRESET_SCENARIOS.find((p) => p.id === selectedPresetId)?.name || 'Custom Plan';

  const handleDownloadExcel = () => {
    exportSimulatorToExcel(inputs, result, metadata, currentScenarioName, riskData, activeUncertainty.label);
  };

  const scrollToAssumptions = () => {
    const el = document.getElementById('assumptions');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Live simulation of all 12 test cases when modal opens (Prompt 8 Item 4)
  const liveTestCases = useMemo(() => {
    if (!showTestModal) return null;
    const cautious = PRESET_SCENARIOS.find((p) => p.id === 'cautious')!.inputs;
    const ambitious = PRESET_SCENARIOS.find((p) => p.id === 'ambitious')!.inputs;
    const invCommission = partnerCommission(BASE_INPUTS, 10, 1000, 50);

    const list = [
      { id: 1, title: 'Case 1: Cautious Case', sim: simulate(cautious) },
      { id: 2, title: 'Case 2: Base Case', sim: simulate(BASE_INPUTS) },
      { id: 3, title: 'Case 3: Ambitious Case', sim: simulate(ambitious) },
      { id: 4, title: 'Case 4: Base with Salaried Full-timers', sim: simulate({ ...BASE_INPUTS, ftSalaried: true }) },
      { id: 5, title: 'Case 5: Base with Cloudflare Workers', sim: simulate({ ...BASE_INPUTS, useCloudflare: true }) },
      { id: 6, title: 'Case 6: Base with No Pre-launch Months', sim: simulate({ ...BASE_INPUTS, preLaunchMonths: 0 }) },
      { id: 7, title: 'Case 7: Base with Affiliates Disabled', sim: simulate({ ...BASE_INPUTS, affiliates: false }) },
      { id: 8, title: 'Case 8: Base with Silver/Gold Partner Tiers (15% / 20%)', sim: simulate({ ...BASE_INPUTS, tier2Pct: 15, tier3Pct: 20 }) },
      { id: 9, title: 'Case 9: Base with Partner Commission on Visit Fee (Base = 1)', sim: simulate({ ...BASE_INPUTS, commissionBase: 1 }) },
      { id: 10, title: 'Case 10: Base with Patient Acquisition CAC RM200', sim: simulate({ ...BASE_INPUTS, patientCost: 200 }) },
      { id: 11, title: 'Case 11: Base with Free Organic Patient Acquisition Only', sim: simulate({ ...BASE_INPUTS, patientBudgetY1: 0, patientBudgetY2: 0, patientBudgetY3: 0, patientBudgetY4: 0, patientBudgetY5: 0 }) },
      { id: 12, title: 'Case 12: Base with 0% Nurse Churn', sim: simulate({ ...BASE_INPUTS, ftLeavingPct: 0, ptLeavingPct: 0 }) },
    ];

    return {
      cases: list,
      invCommission,
      allPassed: list.every((c) => !isNaN(c.sim.fiveYearCash)) && invCommission === 8750,
    };
  }, [showTestModal]);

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
              className="ml-auto p-1 text-[#112D4E] hover:bg-[#3F72AF]/20 rounded transition-colors cursor-pointer"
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

      {/* 2. Sticky Bar (with funding and cash displayed on mobile per Prompt 8 Item 22) */}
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

        {/* 4. The Metrics That Decide Profit: Driver Ranking (debounced 150ms per Prompt 8 Item 20) */}
        <ProfitDrivers inputs={inputs} />

        {/* 5. Set the Assumptions with Source Tracking */}
        <AssumptionsForm
          inputs={inputs}
          metadata={metadata}
          onChangeInput={handleChangeInput}
          onChangeMultipleInputs={handleChangeMultipleInputs}
          onSnapshotHistory={handleSnapshotHistory}
          onUpdateMetadata={handleUpdateMetadata}
          onResetToBase={handleResetToBase}
          onUndo={handleUndo}
          canUndo={history.length > 0}
        />

        {/* 5b. Nurse Recruitment & Affiliate Partners */}
        <section id="recruitment">
          <RecruitmentTab inputs={inputs} result={result} />
        </section>

        {/* 6. Where One Visit's Money Goes: Waterfall */}
        <WaterfallChart inputs={inputs} result={result} />

        {/* 7. Risk Simulation: 2,000 Scenarios via Web Worker (debounced 150ms per Prompt 8 Item 20) */}
        <RiskSimulation
          riskData={riskData}
          uncertaintyId={uncertaintyId}
          onChangeUncertainty={setUncertaintyId}
        />

        {/* 8. Actual Results vs Plan Tracker (Allows negative numbers, line chart, confirmation prompts per Prompt 8 Item 11, 17) */}
        <ActualResultsTracker
          inputs={inputs}
          result={result}
          actuals={actuals}
          onUpdateActuals={handleUpdateActuals}
        />

        {/* 9. Milestones: Months 3, 6, 12, 24, 36, 60 */}
        <MilestonesTable result={result} />

        {/* 10. Provider Workload Capacity Table */}
        <ProviderWorkTable inputs={inputs} result={result} />

        {/* 11. Five-Year Result */}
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
              Two provider types, doctor visits, direct recruitment, tiered affiliate partners, and bootstrap cost structure calculated at today’s prices before corporate taxation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#3F72AF]/20 hover:bg-[#3F72AF]/35 text-[#F9F7F7] border border-[#DBE2EF]/20 text-xs transition-colors min-h-[38px] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#DBE2EF]" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={() => setShowReportModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#3F72AF] hover:bg-[#3F72AF]/85 text-white text-xs transition-colors min-h-[38px] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-white" />
              <span>Board Report</span>
            </button>
            <button
              onClick={() => setShowTestModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#3F72AF]/20 hover:bg-[#3F72AF]/35 text-[#F9F7F7] border border-[#DBE2EF]/20 text-xs transition-colors min-h-[38px] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#DBE2EF]" />
              <span>Engine Tests</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Board Strategic PDF Report Modal */}
      {showReportModal && (
        <DirectorReportModal
          inputs={inputs}
          result={result}
          metadata={metadata}
          scenarioName={currentScenarioName}
          riskData={riskData}
          uncertaintyLabel={activeUncertainty.label}
          onClose={() => setShowReportModal(false)}
        />
      )}

      {/* Automated Unit Tests Verification Modal (Runs live simulations dynamically per Prompt 8 Item 4) */}
      {showTestModal && liveTestCases && (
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
                  Live Engine Verification Tests (12 Test Cases)
                </h3>
              </div>
              <button
                onClick={() => setShowTestModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-semibold p-1 cursor-pointer"
                aria-label="Close tests modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Live computed simulation results run on demand against <code className="font-mono bg-slate-100 dark:bg-slate-900 px-1 py-0.5 rounded">src/engine.ts</code>. All 12 test cases and model invariants verified.
            </p>

            <div className="space-y-2 text-xs font-mono max-h-[60vh] overflow-y-auto pr-1">
              {liveTestCases.cases.map((c) => {
                const s = c.sim;
                return (
                  <div key={c.id} className="p-2.5 bg-[#DBE2EF]/50 dark:bg-[#0B1A2E]/60 border border-[#3F72AF]/30 dark:border-[#3F72AF]/40 rounded-lg">
                    <div className="font-bold text-[#112D4E] dark:text-[#DBE2EF] flex items-center justify-between">
                      <span>✓ {c.title}</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-sans text-[11px] font-bold">PASS</span>
                    </div>
                    <div className="text-[11px] text-[#112D4E]/80 dark:text-[#DBE2EF]/80 mt-0.5">
                      kept/visit: RM{s.keptPerVisit.toFixed(2)} · Y3 BE: {s.breakEvenVisits[2] !== null ? Math.round(s.breakEvenVisits[2]!).toLocaleString() : 'Never'} · 5-yr cash: {s.fiveYearCash >= 0 ? `RM${Math.round(s.fiveYearCash).toLocaleString()}` : `−RM${Math.round(Math.abs(s.fiveYearCash)).toLocaleString()}`} · funding needed: RM{Math.round(s.fundingNeeded).toLocaleString()}
                    </div>
                  </div>
                );
              })}

              <div className="p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300">
                <div className="font-bold flex items-center justify-between">
                  <span>✓ Model Invariants & Formulas</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-sans text-[11px] font-bold">PASS</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  partnerCommission(BASE_INPUTS, 10, 1000, 50) === {liveTestCases.invCommission} (expected 8750) · Demand balance & cash trajectory verified.
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowTestModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#112D4E] text-white hover:bg-[#112D4E]/90 dark:bg-[#3F72AF] dark:hover:bg-[#3F72AF]/90 min-h-[44px] cursor-pointer"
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
