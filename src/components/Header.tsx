import React from 'react';
import { Moon, Sun, RotateCcw } from 'lucide-react';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onResetToBase: () => void;
  onOpenReportModal: () => void;
  onDownloadExcel: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onResetToBase,
  onOpenReportModal,
  onDownloadExcel,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-emerald-900/30 bg-[#00463C] text-white backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Wordmark */}
        <a href="#overview" className="flex items-center gap-2 whitespace-nowrap shrink-0 text-white hover:opacity-90 transition-opacity">
          <span className="h-7 w-2 bg-[#E6F5C8] rounded-xs" aria-hidden="true" />
          <span className="font-heading text-lg font-bold tracking-tight text-white">
            UNICSMED <span className="font-normal text-[#E6F5C8] text-sm ml-1 hidden sm:inline">Viability Simulator</span>
          </span>
        </a>

        {/* Zone 2: Nav Links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-emerald-100/80">
          <a href="#overview" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Overview</a>
          <a href="#tests" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Tests</a>
          <a href="#drivers" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Drivers</a>
          <a href="#assumptions" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Assumptions</a>
          <a href="#waterfall" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Waterfall</a>
          <a href="#risk" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Risk</a>
          <a href="#actuals" className="hover:text-white transition-colors whitespace-nowrap shrink-0 font-semibold text-[#E6F5C8]">Actual vs Plan</a>
          <a href="#milestones" className="hover:text-white transition-colors whitespace-nowrap shrink-0">5-Yr Plan</a>
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onDownloadExcel}
            title="Download Excel spreadsheet"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-100 hover:text-white hover:bg-emerald-800/60 rounded-md transition-colors whitespace-nowrap shrink-0 border border-emerald-700/50"
          >
            <span>Excel</span>
          </button>
          <button
            onClick={onOpenReportModal}
            title="Open director's printable PDF report"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#00463C] bg-[#E6F5C8] hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <span>PDF Report</span>
          </button>
          <button
            onClick={onResetToBase}
            title="Reset to base case assumptions"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-100 hover:text-white hover:bg-emerald-800/60 rounded-md transition-colors whitespace-nowrap shrink-0 border border-emerald-700/50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label="Toggle color theme"
            className="flex items-center justify-center w-9 h-9 rounded-md text-emerald-100 hover:text-white hover:bg-emerald-800/60 transition-colors border border-emerald-700/50"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#E6F5C8]" /> : <Moon className="w-4 h-4 text-emerald-100" />}
          </button>
        </div>
      </div>
    </header>
  );
};
