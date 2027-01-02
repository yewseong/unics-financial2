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
    <header className="sticky top-0 z-40 w-full border-b border-[#3F72AF]/30 bg-[#112D4E] dark:bg-[#0B1A2E] text-[#F9F7F7] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 sm:gap-4 lg:gap-6 px-3 sm:px-6 lg:px-8">
        {/* Zone 1: Wordmark */}
        <a href="#overview" className="flex items-center gap-2 whitespace-nowrap shrink-0 text-[#F9F7F7] hover:opacity-90 transition-opacity">
          <span className="h-7 w-2 bg-[#3F72AF] rounded-xs" aria-hidden="true" />
          <span className="font-heading text-lg font-bold tracking-tight text-[#F9F7F7]">
            UNICSMED <span className="font-normal text-[#DBE2EF] text-[13px] ml-1 hidden sm:inline">Viability Simulator</span>
          </span>
        </a>

        {/* Zone 2: Nav Links (Shown only from 1400px to avoid 1280px laptop button cutoff per Prompt 9 Item 9) */}
        <nav className="hidden min-[1400px]:flex items-center gap-4 text-[13px] font-medium text-[#DBE2EF]/80">
          <a href="#overview" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Overview</a>
          <a href="#tests" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Tests</a>
          <a href="#drivers" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Drivers</a>
          <a href="#assumptions" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Assumptions</a>
          <a href="#recruitment" className="hover:text-white transition-colors whitespace-nowrap shrink-0 font-semibold text-[#DBE2EF]">Recruitment</a>
          <a href="#waterfall" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Waterfall</a>
          <a href="#risk" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Risk</a>
          <a href="#actuals" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Actual vs Plan</a>
          <a href="#milestones" className="hover:text-white transition-colors whitespace-nowrap shrink-0">5-Yr Plan</a>
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onDownloadExcel}
            title="Download Excel spreadsheet"
            className="hidden sm:flex items-center gap-1 px-3 py-1.5 text-[13px] font-medium text-[#DBE2EF] hover:text-white hover:bg-[#3F72AF]/20 rounded-md transition-colors whitespace-nowrap shrink-0 border border-[#3F72AF]/40 min-h-[38px] cursor-pointer"
          >
            <span>Excel</span>
          </button>
          <button
            onClick={onOpenReportModal}
            title="Open board printable PDF report"
            className="hidden sm:flex items-center gap-1 px-3 py-1.5 text-[13px] font-semibold text-white bg-[#3F72AF] hover:bg-[#3F72AF]/80 rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs min-h-[38px] cursor-pointer"
          >
            <span>PDF Report</span>
          </button>
          <button
            onClick={onResetToBase}
            title="Reset to base case assumptions"
            className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium text-[#DBE2EF] hover:text-white hover:bg-[#3F72AF]/20 rounded-md transition-colors whitespace-nowrap shrink-0 border border-[#3F72AF]/40 min-h-[38px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label="Toggle color theme"
            className="flex items-center justify-center w-9 h-9 min-h-[38px] rounded-md text-[#DBE2EF] hover:text-white hover:bg-[#3F72AF]/20 transition-colors border border-[#3F72AF]/40 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#DBE2EF]" /> : <Moon className="w-4 h-4 text-[#DBE2EF]" />}
          </button>
        </div>
      </div>
    </header>
  );
};
