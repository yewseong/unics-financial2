import React, { useState } from 'react';
import type { Inputs } from '../../engine.ts';
import type { PageId } from '../../constants/pageInputs.ts';
import { PAGE_INPUTS } from '../../constants/pageInputs.ts';
import { INPUT_CATEGORIES, BASE_INPUTS } from '../../constants/presets.ts';
import type { AssumptionsMetadataMap, AssumptionSource } from '../../types.ts';
import { parseNumberInput } from '../../utils/actuals.ts';

interface VariablePanelProps {
  activePage: PageId;
  inputs: Inputs;
  setInputs: (inputs: Inputs) => void;
  metadata: AssumptionsMetadataMap;
  setMetadata: React.Dispatch<React.SetStateAction<AssumptionsMetadataMap>>;
  isOpenMobile: boolean;
  setIsOpenMobile: (open: boolean) => void;
}

// Build a quick lookup dictionary for field definitions
const ALL_FIELDS = INPUT_CATEGORIES.flatMap((c) => c.fields);
const FIELD_MAP = Object.fromEntries(ALL_FIELDS.map((f) => [f.key, f]));

export const VariablePanel: React.FC<VariablePanelProps> = ({
  activePage,
  inputs,
  setInputs,
  metadata,
  setMetadata,
  isOpenMobile,
  setIsOpenMobile,
}) => {
  const [showMore, setShowMore] = useState(false);
  const [openHelpKey, setOpenHelpKey] = useState<string | null>(null);

  const pageConfig = PAGE_INPUTS[activePage] || { visible: [], more: [] };

  const handleFieldChange = (key: keyof Inputs, value: number | boolean) => {
    setInputs({
      ...inputs,
      [key]: value,
    });
  };

  const handleSetSource = (key: string, source: AssumptionSource) => {
    setMetadata((prev) => ({
      ...prev,
      [key]: {
        source,
        note: prev[key as keyof AssumptionsMetadataMap]?.note || '',
      },
    }));
  };

  const handleSetNote = (key: string, note: string) => {
    setMetadata((prev) => ({
      ...prev,
      [key]: {
        source: prev[key as keyof AssumptionsMetadataMap]?.source || 'Estimate',
        note,
      },
    }));
  };

  const renderFieldItem = (key: keyof Inputs) => {
    const fieldDef = FIELD_MAP[key];
    if (!fieldDef) return null;

    const curVal = inputs[key];
    const baseVal = BASE_INPUTS[key];
    const isChanged = curVal !== baseVal;
    const isHelpOpen = openHelpKey === key;
    const meta = metadata[key as keyof AssumptionsMetadataMap] || { source: 'Estimate', note: '' };

    return (
      <div
        key={key}
        className={`py-3 px-2 border-b border-slate-300/60 dark:border-slate-700/60 text-xs sm:text-sm ${
          isChanged ? 'border-l-4 border-[#3F72AF] pl-2 bg-[#3F72AF]/5 dark:bg-[#3F72AF]/10' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-1 mb-1">
          <div className="font-semibold text-slate-800 dark:text-slate-200 leading-snug">
            {fieldDef.label}
          </div>
          <button
            onClick={() => setOpenHelpKey(isHelpOpen ? null : key)}
            className="text-slate-400 hover:text-[#3F72AF] px-1 rounded text-xs font-mono"
            title="Assumption source & notes"
          >
            i
          </button>
        </div>

        <div className="flex items-center gap-2 mb-1">
          <div className="flex-1 flex items-center gap-1">
            <input
              type="number"
              value={String(curVal)}
              onChange={(e) => {
                const parsed = parseNumberInput(e.target.value);
                if (parsed !== null) {
                  handleFieldChange(key, parsed);
                }
              }}
              className="w-20 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-right font-mono text-xs"
              step={fieldDef.step}
              min={fieldDef.min}
              max={fieldDef.max}
            />
            {fieldDef.unit && <span className="text-slate-500 font-mono text-xs">{fieldDef.unit}</span>}
          </div>
          <div className="text-right text-[11px] text-slate-500 font-mono">
            Base: {typeof baseVal === 'number' ? baseVal.toLocaleString() : String(baseVal)}
          </div>
        </div>

        {fieldDef.min !== undefined && fieldDef.max !== undefined && typeof curVal === 'number' && (
          <input
            type="range"
            min={fieldDef.min}
            max={fieldDef.max}
            step={fieldDef.step}
            value={curVal}
            onChange={(e) => handleFieldChange(key, parseFloat(e.target.value))}
            className="w-full accent-[#3F72AF] h-1 bg-slate-300 dark:bg-slate-700 rounded cursor-pointer"
          />
        )}

        {isHelpOpen && (
          <div className="mt-2 p-2 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700 text-[11px] space-y-2">
            <div className="flex gap-1">
              {(['Estimate', 'Quote received', 'Pilot result'] as AssumptionSource[]).map((src) => (
                <button
                  key={src}
                  onClick={() => handleSetSource(key, src)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                    meta.source === src ? 'bg-[#3F72AF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Add reference note..."
              value={meta.note}
              onChange={(e) => handleSetNote(key, e.target.value)}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
            />
            {fieldDef.helpText && <div className="text-slate-500 italic">{fieldDef.helpText}</div>}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      className={`fixed lg:sticky top-0 lg:top-[53px] left-0 z-40 w-full sm:w-80 h-full lg:h-[calc(100vh-53px)] bg-[#DBE2EF] dark:bg-slate-900 border-r border-slate-300 dark:border-slate-800 flex flex-col transition-transform duration-300 shadow-lg lg:shadow-none ${
        isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      <div className="p-4 bg-[#112D4E] text-white flex items-center justify-between lg:hidden">
        <h3 className="font-bold text-sm">Parameters ({activePage})</h3>
        <button
          onClick={() => setIsOpenMobile(false)}
          className="text-white hover:text-slate-200 p-1 font-bold"
        >
          ✕ Close
        </button>
      </div>

      <div className="p-3 bg-[#DBE2EF] dark:bg-slate-900 border-b border-slate-300 dark:border-slate-800 hidden lg:block">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Page Variables ({activePage})
        </h4>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {pageConfig.visible.map((key) => renderFieldItem(key))}

        {pageConfig.more.length > 0 && (
          <div className="pt-2">
            <button
              onClick={() => setShowMore(!showMore)}
              className="w-full py-2 px-3 bg-[#3F72AF]/10 hover:bg-[#3F72AF]/20 text-[#112D4E] dark:text-[#DBE2EF] font-semibold rounded text-xs flex items-center justify-between transition-colors"
            >
              <span>More settings ({pageConfig.more.length})</span>
              <span>{showMore ? '▲' : '▼'}</span>
            </button>

            {showMore && (
              <div className="mt-2 space-y-2 border-t border-slate-300 dark:border-slate-700 pt-2">
                {pageConfig.more.map((key) => renderFieldItem(key))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
