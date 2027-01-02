import React, { useEffect, useRef, useState } from 'react';
import type { PageId } from '../../constants/pageInputs.ts';
import { PRESET_SCENARIOS } from '../../constants/presets.ts';
import { PAGES } from '../../pages/pages.tsx';

export type MenuItem = 'saved' | 'actuals' | 'excel' | 'pdf' | 'tests' | 'theme';
interface Props {
  page: PageId | null; // null on Saved scenarios, Actual results and Engine tests
  onPage: (page: PageId) => void;
  presetId: string;
  onPreset: (id: string) => void;
  onUndo: () => void;
  canUndo: boolean;
  dark: boolean;
  onMenu: (item: MenuItem) => void;
  account: string; // "Sign in", or the person's name
  onAccount: () => void;
}
const ORDER = ['cautious', 'base', 'ambitious'];

export const TopBar: React.FC<Props> = ({ page, onPage, presetId, onPreset, onUndo, canUndo, dark, onMenu, account, onAccount }) => {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, []);
  const items: [MenuItem, string][] = [['actuals', 'Actual results'], ['excel', 'Download Excel'], ['pdf', 'PDF report'], ['tests', 'Engine tests'], ['theme', dark ? 'Light mode' : 'Dark mode']];
  return (
    <div className="hd">
      <div className="hr">
        <strong>UNICSMED profit simulator</strong>
        <div className="pick">
          <span>Compare base with</span>
          {ORDER.map((id) => (
            <button key={id} type="button" aria-pressed={presetId === id} onClick={() => onPreset(id)}>
              {id === 'base' ? 'Same as base' : PRESET_SCENARIOS.find((p) => p.id === id)!.name}
            </button>
          ))}
          {presetId === 'custom' && <button type="button" aria-pressed="true">Your own</button>}
          <button type="button" onClick={onUndo} disabled={!canUndo}>Undo</button>
          <button type="button" onClick={() => onMenu('saved')}>Saved</button>
          <button type="button" className="who" onClick={onAccount}>{account}</button>
          <div className="menu" ref={menu}>
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>More</button>
            {open && <div>{items.map(([id, label]) => <button key={id} type="button" onClick={() => { setOpen(false); onMenu(id); }}>{label}</button>)}</div>}
          </div>
        </div>
      </div>
      <nav className="tabs" aria-label="Pages">
        {PAGES.map((p) => <button key={p.id} type="button" aria-current={p.id === page ? 'page' : undefined} onClick={() => onPage(p.id)}>{p.tab}</button>)}
      </nav>
    </div>
  );
};
