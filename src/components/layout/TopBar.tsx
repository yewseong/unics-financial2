import React, { useState, useRef, useEffect } from 'react';
import type { Inputs } from '../../engine.ts';
import { PRESET_SCENARIOS, BASE_INPUTS } from '../../constants/presets.ts';

interface TopBarProps {
  inputs: Inputs;
  setInputs: (inputs: Inputs) => void;
  currentPreset: string;
  onSelectPreset: (presetId: string) => void;
  onUndo: () => void;
  canUndo: boolean;
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
  onOpenView: (view: 'saved' | 'actuals' | 'excel' | 'pdf' | 'tests' | 'main') => void;
  currentView: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  inputs,
  setInputs,
  currentPreset,
  onSelectPreset,
  onUndo,
  canUndo,
  darkMode,
  setDarkMode,
  onOpenView,
  currentView,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="bg-[#112D4E] text-white px-4 py-3 flex items-center justify-between flex-wrap gap-3 shadow-md relative z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onOpenView('main')}
          className="text-lg font-bold tracking-tight hover:text-[#DBE2EF] transition-colors text-left flex items-center gap-2"
        >
          <span className="w-3 h-3 rounded-full bg-[#3F72AF] inline-block"></span>
          UNICSMED profit simulator
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap text-sm">
        <span className="text-slate-300 font-medium text-xs sm:text-sm">Compare base with:</span>
        <div className="inline-flex rounded-md shadow-sm bg-[#3F72AF]/30 p-0.5 gap-0.5">
          {PRESET_SCENARIOS.map((p) => {
            const isSelected = currentPreset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onSelectPreset(p.id)}
                className={`px-3 py-1.5 rounded text-xs sm:text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-white text-[#112D4E] shadow'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                {p.name}
              </button>
            );
          })}
          {currentPreset === 'custom' && (
            <span className="px-3 py-1.5 rounded text-xs sm:text-sm font-medium bg-amber-500 text-white shadow">
              Your own
            </span>
          )}
        </div>

        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`px-3 py-1.5 rounded text-xs sm:text-sm font-medium border border-white/20 transition-colors ${
            canUndo ? 'hover:bg-white/10 text-white' : 'opacity-40 cursor-not-allowed text-slate-400'
          }`}
          title="Undo last change"
        >
          Undo
        </button>
      </div>

      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setMoreOpen(!moreOpen)}
          className="px-3 py-1.5 rounded text-sm font-medium bg-[#3F72AF] hover:bg-[#3F72AF]/80 text-white flex items-center gap-1.5 shadow"
        >
          <span>More</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {moreOpen && (
          <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 text-sm">
            <button
              onClick={() => { setMoreOpen(false); onOpenView('saved'); }}
              className={`w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between ${currentView === 'saved' ? 'font-bold text-[#3F72AF]' : ''}`}
            >
              <span>Saved scenarios</span>
            </button>
            <button
              onClick={() => { setMoreOpen(false); onOpenView('actuals'); }}
              className={`w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between ${currentView === 'actuals' ? 'font-bold text-[#3F72AF]' : ''}`}
            >
              <span>Actual results</span>
            </button>
            <button
              onClick={() => { setMoreOpen(false); onOpenView('excel'); }}
              className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Download Excel
            </button>
            <button
              onClick={() => { setMoreOpen(false); onOpenView('pdf'); }}
              className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              PDF report
            </button>
            <button
              onClick={() => { setMoreOpen(false); onOpenView('tests'); }}
              className={`w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between ${currentView === 'tests' ? 'font-bold text-[#3F72AF]' : ''}`}
            >
              <span>Engine tests</span>
            </button>
            <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
            <button
              onClick={() => { setMoreOpen(false); setDarkMode(!darkMode); }}
              className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between"
            >
              <span>Dark mode</span>
              <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">{darkMode ? 'On' : 'Off'}</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
