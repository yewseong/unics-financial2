import React from 'react';
import type { PageId } from '../../constants/pageInputs.ts';

interface PageTabsProps {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
}

const PAGES: { id: PageId; label: string }[] = [
  { id: 'drivers', label: 'Profit drivers' },
  { id: 'price', label: 'Price' },
  { id: 'patients', label: 'Patients' },
  { id: 'nurses', label: 'Nurses' },
  { id: 'costs', label: 'Costs' },
  { id: 'cash', label: 'Cash' },
  { id: 'verdict', label: 'Verdict' },
];

export const PageTabs: React.FC<PageTabsProps> = ({ activePage, setActivePage }) => {
  return (
    <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 flex overflow-x-auto no-scrollbar shadow-sm">
      <div className="flex gap-1 sm:gap-2">
        {PAGES.map((p) => {
          const isActive = activePage === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setActivePage(p.id)}
              className={`px-4 py-3 text-sm sm:text-base font-semibold border-b-2 whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-[#112D4E] dark:border-[#3F72AF] text-[#112D4E] dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
