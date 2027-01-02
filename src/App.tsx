import React, { useEffect, useMemo, useRef, useState } from 'react';
import './simulator.css';
import type { Inputs } from './engine.ts';
import { simulate } from './engine.ts';
import type { ActualMonthData, AssumptionsMetadataMap, RiskResult, SavedScenario } from './types.ts';
import type { PageId } from './constants/pageInputs.ts';
import { BASE_INPUTS, PRESET_SCENARIOS } from './constants/presets.ts';
import {
  hasStoredInputs, loadStoredActuals, loadStoredAssumptionsMetadata, loadStoredInputs, loadStoredScenarios, loadStoredTheme, MIGRATION_NOTICE_MESSAGE,
  sanitizeInputs, saveStoredActuals, saveStoredAssumptionsMetadata, saveStoredInputs, saveStoredScenarios, saveStoredTheme,
} from './utils/storage.ts';
import { exportSimulatorToExcel } from './utils/excelExport.ts';
import { runRiskSimulation } from './utils/risk.ts';
import { TopBar } from './components/layout/TopBar.tsx';
import type { MenuItem } from './components/layout/TopBar.tsx';
import { VariablePanel } from './components/layout/VariablePanel.tsx';
import { UNCERTAINTY_LEVELS } from './components/RiskSimulation.tsx';
import { AccountDialog } from './components/AccountDialog.tsx';
import { ActualResultsTracker } from './components/ActualResultsTracker.tsx';
import { DirectorReportModal } from './components/DirectorReportModal.tsx';
import { PAGES } from './pages/pages.tsx';
import { EngineTests } from './pages/EngineTests.tsx';
import { SavedScenarios } from './pages/SavedScenarios.tsx';
import { useTeam } from './team.ts';

type View = PageId | 'saved' | 'actuals' | 'tests';
const VIEWS: View[] = [...PAGES.map((p) => p.id), 'saved', 'actuals', 'tests'];
const viewFromAddress = (): View => VIEWS.find((v) => `#${v}` === window.location.hash) ?? 'drivers';

const same = (a: Inputs, b: Inputs) => (Object.keys(BASE_INPUTS) as (keyof Inputs)[]).every((k) => a[k] === b[k]);
const presetOf = (s: Inputs) => PRESET_SCENARIOS.find((p) => same(p.inputs, s))?.id ?? 'custom';
const FIRST = PRESET_SCENARIOS.find((p) => p.id === 'ambitious')!.inputs;
const BASE_RESULT = simulate(BASE_INPUTS);

// Saved work from this browser, read once. A first visit starts on the Ambitious case, which shows what profit takes
function readSaved() {
  const stored = hasStoredInputs() ? loadStoredInputs() : { inputs: FIRST, wasMigrated: false };
  if (stored.wasMigrated) saveStoredInputs(stored.inputs); // show the notice once
  const scenarios = loadStoredScenarios();
  return { inputs: stored.inputs, scenarios: scenarios.scenarios, migrated: stored.wasMigrated || scenarios.wasAnyMigrated };
}

export default function App() {
  const [saved] = useState(readSaved);
  const [inputs, setInputs] = useState<Inputs>(saved.inputs);
  const [history, setHistory] = useState<Inputs[]>([]);
  const [scenarios, setScenarios] = useState<SavedScenario[]>(saved.scenarios);
  const [metadata, setMetadata] = useState<AssumptionsMetadataMap>(loadStoredAssumptionsMetadata);
  const [actuals, setActuals] = useState<ActualMonthData[]>(loadStoredActuals);
  const [dark, setDark] = useState(() => loadStoredTheme() === 'dark');
  const [notice, setNotice] = useState(saved.migrated);
  const [view, setView] = useState<View>(viewFromAddress);
  const [pdf, setPdf] = useState(false);
  const [uncertaintyId, setUncertaintyId] = useState('informed');
  const [risk, setRisk] = useState<RiskResult | null>(null);
  const [baseRisk, setBaseRisk] = useState<RiskResult | null>(null);
  const [account, setAccount] = useState(false);
  const lastEdit = useRef(0);
  const team = useTeam();

  const result = useMemo(() => simulate(inputs), [inputs]);
  const level = UNCERTAINTY_LEVELS.find((l) => l.id === uncertaintyId) ?? UNCERTAINTY_LEVELS[1];
  const presetId = presetOf(inputs);
  const presetName = PRESET_SCENARIOS.find((p) => p.id === presetId)?.name;
  const name = presetId === 'custom' ? 'Your scenario' : presetId === 'base' ? 'Base case' : `${presetName} case`;

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  useEffect(() => {
    const follow = () => { setView(viewFromAddress()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  // The risk simulation runs in the background, and only while its result is on screen
  const needRisk = view === 'verdict' || pdf;
  useEffect(() => { setRisk(null); }, [inputs, level]);
  useEffect(() => { setBaseRisk(null); }, [level]);
  useEffect(() => {
    if (!needRisk) return;
    let worker: Worker | null = null;
    const timer = setTimeout(() => {
      worker = new Worker(new URL('./workers/risk.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; result?: RiskResult }>) => {
        if (e.data.result) (e.data.id === 1 ? setRisk : setBaseRisk)(e.data.result);
      };
      worker.postMessage({ id: 1, inputs, multiplier: level.multiplier, count: 2000 });
      worker.postMessage({ id: 2, inputs: BASE_INPUTS, multiplier: level.multiplier, count: 2000 });
    }, 150);
    return () => { clearTimeout(timer); worker?.terminate(); };
  }, [needRisk, inputs, level]);

  const change = (next: Inputs, undoable = true) => {
    if (undoable) setHistory((h) => [...h.slice(-49), inputs]);
    setInputs(next);
    saveStoredInputs(next);
  };
  // One slider drag has one editId, so one Undo reverses all of it
  const edit = (next: Inputs, editId: number) => {
    change(next, editId !== lastEdit.current);
    lastEdit.current = editId;
  };
  const undo = () => {
    if (!history.length) return;
    change(history[history.length - 1], false);
    setHistory((h) => h.slice(0, -1));
    lastEdit.current = 0;
  };
  const go = (v: View) => { window.location.hash = v; };
  const updateMetadata = (m: AssumptionsMetadataMap) => { setMetadata(m); saveStoredAssumptionsMetadata(m); };
  const updateActuals = (a: ActualMonthData[]) => { setActuals(a); saveStoredActuals(a); };
  const updateScenarios = (s: SavedScenario[]) => { setScenarios(s); saveStoredScenarios(s); };

  const menu = (item: MenuItem) => {
    if (item === 'excel') exportSimulatorToExcel(inputs, result, metadata, name, risk ?? runRiskSimulation(inputs, level.multiplier, 2000), level.label);
    else if (item === 'pdf') setPdf(true);
    else if (item === 'theme') { saveStoredTheme(dark ? 'light' : 'dark'); setDark(!dark); }
    else go(item);
  };
  const loadScenario = (s: Pick<SavedScenario, 'inputs' | 'metadata'> & { actuals?: ActualMonthData[] }) => {
    const clean = sanitizeInputs(s.inputs);
    if (clean.wasMigrated) setNotice(true);
    change(clean.inputs);
    if (s.metadata && Object.keys(s.metadata).length) updateMetadata(s.metadata);
    if (s.actuals) updateActuals(s.actuals);
    go('drivers');
  };

  const index = PAGES.findIndex((p) => p.id === view);
  const page = PAGES[index], next = PAGES[index + 1];
  return (
    <div className="ps">
      {notice && <div className="note"><span>{MIGRATION_NOTICE_MESSAGE}</span><button type="button" className="more" onClick={() => setNotice(false)}>Close</button></div>}
      <TopBar page={page?.id ?? null} onPage={go} presetId={presetId} onPreset={(id) => change(PRESET_SCENARIOS.find((p) => p.id === id)!.inputs)}
        onUndo={undo} canUndo={history.length > 0} dark={dark} onMenu={menu}
        account={team.user ? team.user.displayName || team.user.email || 'Account' : 'Sign in'} onAccount={() => setAccount(true)} />
      {page ? (
        <div className="ly">
          <VariablePanel page={page.id} title={page.panel} inputs={inputs} onEdit={edit} metadata={metadata} onMetadata={updateMetadata} />
          <main className="mn">
            <page.Page inputs={inputs} base={BASE_RESULT} scenario={result} name={name} risk={risk} baseRisk={baseRisk} uncertaintyId={uncertaintyId} onUncertainty={setUncertaintyId} />
            {next && <button type="button" className="btn" onClick={() => go(next.id)}>Next: {next.tab}</button>}
          </main>
        </div>
      ) : (
        <main className="mn">
          <button type="button" className="more" onClick={() => go('drivers')}>Back to the simulator</button>
          {view === 'saved' && (
            <SavedScenarios inputs={inputs} metadata={metadata} team={team} onAccount={() => setAccount(true)} device={scenarios} onDevice={updateScenarios} onLoad={loadScenario} />
          )}
          {view === 'actuals' && <ActualResultsTracker inputs={inputs} result={result} actuals={actuals} onUpdateActuals={updateActuals} />}
          {view === 'tests' && <EngineTests />}
        </main>
      )}
      {pdf && <DirectorReportModal inputs={inputs} result={result} metadata={metadata} scenarioName={name} riskData={risk} uncertaintyLabel={level.label} onClose={() => setPdf(false)} />}
      {account && <AccountDialog team={team} onClose={() => setAccount(false)} />}
    </div>
  );
}
