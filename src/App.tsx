/** * @license * SPDX-License-Identifier: Apache-2.0 */import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { Inputs } from './engine.ts';
import { simulate } from './engine.ts';
import { BASE_INPUTS, PRESET_SCENARIOS, DEFAULT_ASSUMPTIONS_METADATA } from './constants/presets.ts';
import type { PageId } from './constants/pageInputs.ts';
import {
  SavedScenario,
  AssumptionsMetadataMap,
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
import { TopBar } from './components/layout/TopBar.tsx';
import { PageTabs } from './components/layout/PageTabs.tsx';
import { VariablePanel } from './components/layout/VariablePanel.tsx';
import { ProfitDriversPage } from './pages/ProfitDriversPage.tsx';
import { PricePage } from './pages/PricePage.tsx';
import { PatientsPage } from './pages/PatientsPage.tsx';
import { NursesPage } from './pages/NursesPage.tsx';
import { CostsPage } from './pages/CostsPage.tsx';
import { CashPage } from './pages/CashPage.tsx';
import { VerdictPage } from './pages/VerdictPage.tsx';
import { ViabilityTests } from './components/ViabilityTests.tsx';
import { UNCERTAINTY_LEVELS } from './components/RiskSimulation.tsx';
import { ScenarioCompare } from './components/ScenarioCompare.tsx';
import { ActualResultsTracker } from './components/ActualResultsTracker.tsx';
import { DirectorReportModal } from './components/DirectorReportModal.tsx';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [inputs, setInputs] = useState<Inputs>(PRESET_SCENARIOS.find((p) => p.id === 'cautious')?.inputs || BASE_INPUTS);
  const [metadata, setMetadata] = useState<AssumptionsMetadataMap>(DEFAULT_ASSUMPTIONS_METADATA);
  const [actuals, setActuals] = useState<ActualMonthData[]>([]);
  const [history, setHistory] = useState<Inputs[]>([]);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('cautious');
  const [activePage, setActivePage] = useState<PageId>('drivers');
  const [currentView, setCurrentView] = useState<'main' | 'saved' | 'actuals' | 'tests' | 'pdf'>('main');
  const [isMobileVariablesOpen, setIsMobileVariablesOpen] = useState(false);
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);

  // Uncertainty level state for risk simulation
  const [uncertaintyId, setUncertaintyId] = useState<string>('informed');
  const activeUncertainty = UNCERTAINTY_LEVELS.find((l) => l.id === uncertaintyId) || UNCERTAINTY_LEVELS[1];
  const [riskData, setRiskData] = useState<RiskResult | null>(null);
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

  // Debounced risk simulation trigger when verdict or PDF report or main simulation runs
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
          // Keep current risk data
        }
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [inputs, activeUncertainty.multiplier]);

  // Initialize from localStorage on mount and hash routing
  useEffect(() => {
    const savedTheme = loadStoredTheme();
    setTheme(savedTheme);
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    const { inputs: storedInputs, wasMigrated: inputsMigrated } = loadStoredInputs();
    if (storedInputs && Object.keys(storedInputs).length > 0) {
      setInputs(storedInputs);
      const matched = PRESET_SCENARIOS.find((p) => JSON.stringify(p.inputs) === JSON.stringify(storedInputs));
      setSelectedPresetId(matched ? matched.id : 'custom');
    }

    const storedMetadata = loadStoredAssumptionsMetadata();
    setMetadata(storedMetadata);
    const storedActuals = loadStoredActuals();
    setActuals(storedActuals);
    const { scenarios: storedScenarios, wasAnyMigrated: scenariosMigrated } = loadStoredScenarios();
    setSavedScenarios(storedScenarios);

    if (inputsMigrated || scenariosMigrated) {
      setMigrationNotice(MIGRATION_NOTICE_MESSAGE);
    }

    // Handle initial hash
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '');
      if (hash === 'saved') {
        setCurrentView('saved');
      } else if (hash === 'actuals') {
        setCurrentView('actuals');
      } else if (hash === 'tests') {
        setCurrentView('tests');
      } else if (['drivers', 'price', 'patients', 'nurses', 'costs', 'cash', 'verdict'].includes(hash)) {
        setActivePage(hash as PageId);
        setCurrentView('main');
      }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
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

  const handleSetInputs = (newInputs: Inputs) => {
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(newInputs);
    saveStoredInputs(newInputs);
    const matched = PRESET_SCENARIOS.find((p) => JSON.stringify(p.inputs) === JSON.stringify(newInputs));
    setSelectedPresetId(matched ? matched.id : 'custom');
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === presetId);
    if (!preset) return;
    setHistory((prev) => [...prev.slice(-20), inputs]);
    setInputs(preset.inputs);
    saveStoredInputs(preset.inputs);
    setSelectedPresetId(preset.id);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setInputs(prev);
    saveStoredInputs(prev);
    const matched = PRESET_SCENARIOS.find((p) => JSON.stringify(p.inputs) === JSON.stringify(prev));
    setSelectedPresetId(matched ? matched.id : 'custom');
  };

  const handleOpenView = (view: 'saved' | 'actuals' | 'excel' | 'pdf' | 'tests' | 'main') => {
    if (view === 'excel') {
      exportSimulatorToExcel(inputs, result, metadata, scenarioName, riskData, activeUncertainty.label);
      return;
    }
    if (view === 'pdf') {
      setCurrentView('pdf');
      return;
    }
    if (view === 'main') {
      setCurrentView('main');
      window.location.hash = `#${activePage}`;
      return;
    }
    setCurrentView(view);
    window.location.hash = `#${view}`;
  };

  const handleSetActivePage = (page: PageId) => {
    setActivePage(page);
    setCurrentView('main');
    window.location.hash = `#${page}`;
  };

  // Scenario handlers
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
    const { inputs: cleanInputs, wasMigrated } = sanitizeInputs(scenario.inputs);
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
    const matched = PRESET_SCENARIOS.find((p) => JSON.stringify(p.inputs) === JSON.stringify(cleanInputs));
    setSelectedPresetId(matched ? matched.id : 'custom');
    setCurrentView('main');
  };

  const activePresetObj = PRESET_SCENARIOS.find((p) => p.id === selectedPresetId);
  const scenarioName = activePresetObj ? activePresetObj.name : 'Custom Scenario';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col font-sans">
      {migrationNotice && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-between z-50">
          <span>{migrationNotice}</span>
          <button onClick={() => setMigrationNotice(null)} className="font-bold px-2 py-0.5 bg-amber-600 text-white rounded">✕</button>
        </div>
      )}

      <TopBar
        inputs={inputs}
        setInputs={handleSetInputs}
        currentPreset={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        onUndo={handleUndo}
        canUndo={history.length > 0}
        darkMode={theme === 'dark'}
        setDarkMode={handleToggleTheme}
        onOpenView={handleOpenView}
        currentView={currentView}
      />

      {currentView === 'saved' && (
        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Saved scenarios</h2>
            <button
              onClick={() => handleOpenView('main')}
              className="px-4 py-2 bg-[#3F72AF] text-white rounded-lg text-sm font-semibold"
            >
              ← Back to simulator
            </button>
          </div>
          <ScenarioCompare
            savedScenarios={savedScenarios}
            currentInputs={inputs}
            onSaveScenario={handleSaveScenario}
            onLoadScenario={handleLoadScenario}
            onDeleteScenario={handleDeleteScenario}
          />
        </main>
      )}

      {currentView === 'actuals' && (
        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Actual results tracker</h2>
            <button
              onClick={() => handleOpenView('main')}
              className="px-4 py-2 bg-[#3F72AF] text-white rounded-lg text-sm font-semibold"
            >
              ← Back to simulator
            </button>
          </div>
          <ActualResultsTracker
            inputs={inputs}
            result={result}
            actuals={actuals}
            onUpdateActuals={(upd) => {
              setActuals(upd);
              saveStoredActuals(upd);
            }}
          />
        </main>
      )}

      {currentView === 'tests' && (
        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Engine viability tests</h2>
            <button
              onClick={() => handleOpenView('main')}
              className="px-4 py-2 bg-[#3F72AF] text-white rounded-lg text-sm font-semibold"
            >
              ← Back to simulator
            </button>
          </div>
          <ViabilityTests inputs={inputs} result={result} />
        </main>
      )}

      {currentView === 'main' && (
        <>
          <PageTabs activePage={activePage} setActivePage={handleSetActivePage} />

          <div className="flex-1 flex relative">
            <VariablePanel
              activePage={activePage}
              inputs={inputs}
              setInputs={handleSetInputs}
              metadata={metadata}
              setMetadata={setMetadata}
              isOpenMobile={isMobileVariablesOpen}
              setIsOpenMobile={setIsMobileVariablesOpen}
            />

            <main className="flex-1 overflow-y-auto p-4 sm:p-8">
              {activePage === 'drivers' && (
                <ProfitDriversPage
                  inputs={inputs}
                  currentPreset={selectedPresetId}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}

              {activePage === 'price' && (
                <PricePage
                  inputs={inputs}
                  onNavigate={handleSetActivePage}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}

              {activePage === 'patients' && (
                <PatientsPage
                  inputs={inputs}
                  onNavigate={handleSetActivePage}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}

              {activePage === 'nurses' && (
                <NursesPage
                  inputs={inputs}
                  onNavigate={handleSetActivePage}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}

              {activePage === 'costs' && (
                <CostsPage
                  inputs={inputs}
                  onNavigate={handleSetActivePage}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}

              {activePage === 'cash' && (
                <CashPage
                  inputs={inputs}
                  onNavigate={handleSetActivePage}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}

              {activePage === 'verdict' && (
                <VerdictPage
                  inputs={inputs}
                  riskData={riskData}
                  uncertaintyId={uncertaintyId}
                  setUncertaintyId={setUncertaintyId}
                  onOpenMobileVariables={() => setIsMobileVariablesOpen(true)}
                />
              )}
            </main>
          </div>
        </>
      )}

      {currentView === 'pdf' && (
        <DirectorReportModal
          inputs={inputs}
          result={result}
          metadata={metadata}
          scenarioName={scenarioName}
          riskData={riskData}
          uncertaintyLabel={activeUncertainty.label}
          onClose={() => setCurrentView('main')}
        />
      )}
    </div>
  );
}
