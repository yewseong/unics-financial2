import React, { useState, useEffect, useMemo } from 'react';
import { Inputs, simulate, hostingUsd } from '../engine.ts';
import { INPUT_CATEGORIES } from '../constants/presets.ts';
import { AssumptionsMetadataMap, AssumptionSource } from '../types.ts';
import { INPUT_LIMITS } from '../utils/storage.ts';
import { formatRM } from '../utils/format.ts';
import { computeShareSplit } from '../utils/shares.ts';
import { RotateCcw, Undo2, HelpCircle, Tag, Server, Check } from 'lucide-react';

interface NumberBoxProps {
  id: string;
  field: { min: number; max: number; step: number; unit?: string };
  value: number;
  onCommit: (val: number) => void;
}

const NumberBox: React.FC<NumberBoxProps> = ({ id, field, value, onCommit }) => {
  const [localStr, setLocalStr] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState<boolean>(false);

  useEffect(() => {
    if (!isFocused) {
      setLocalStr(String(value));
    }
  }, [value, isFocused]);

  const commitValue = () => {
    const trimmed = localStr.trim();
    if (trimmed === '' || isNaN(Number(trimmed))) {
      setLocalStr(String(value));
      return;
    }
    const parsed = parseFloat(trimmed);
    const clamped = Math.max(field.min, Math.min(field.max, parsed));
    setLocalStr(String(clamped));
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  return (
    <input
      id={id}
      type="number"
      min={field.min}
      max={field.max}
      step={field.step}
      value={localStr}
      onFocus={() => setIsFocused(true)}
      onChange={(e) => setLocalStr(e.target.value)}
      onBlur={() => {
        setIsFocused(false);
        commitValue();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commitValue();
          (e.target as HTMLInputElement).blur();
        } else if (e.key === 'Escape') {
          setLocalStr(String(value));
          (e.target as HTMLInputElement).blur();
        }
      }}
      className={`block w-full py-2.5 px-3 text-[13px] font-mono font-medium text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-[#3F72AF] dark:focus:ring-[#7FA8D9] focus:border-transparent outline-none transition-all min-h-[44px] ${
        field.unit === 'RM' ? 'rounded-r-lg' : field.unit === '%' ? 'rounded-l-lg' : 'rounded-lg'
      }`}
    />
  );
};

interface AssumptionsFormProps {
  inputs: Inputs;
  metadata: AssumptionsMetadataMap;
  onChangeInput: (key: keyof Inputs, value: number | boolean, recordHistory?: boolean) => void;
  onChangeMultipleInputs?: (updates: Partial<Inputs>, recordHistory?: boolean) => void;
  onSnapshotHistory?: () => void;
  onUpdateMetadata: (key: keyof Inputs, meta: { source: AssumptionSource; note: string }) => void;
  onResetToBase: () => void;
  onUndo: () => void;
  canUndo: boolean;
}

const SOURCE_OPTIONS: { id: AssumptionSource; label: string; activeClass: string }[] = [
  { id: 'Estimate', label: 'Estimate', activeClass: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-800' },
  { id: 'Quote received', label: 'Quote', activeClass: 'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950/80 dark:text-blue-200 dark:border-blue-800' },
  { id: 'Pilot result', label: 'Pilot', activeClass: 'bg-[#DBE2EF] text-[#112D4E] border-[#3F72AF]/40 dark:bg-[#112D4E] dark:text-[#DBE2EF] dark:border-[#3F72AF]/60' },
];

export const AssumptionsForm: React.FC<AssumptionsFormProps> = ({
  inputs,
  metadata,
  onChangeInput,
  onChangeMultipleInputs,
  onSnapshotHistory,
  onUpdateMetadata,
  onResetToBase,
  onUndo,
  canUndo,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openHelpKey, setOpenHelpKey] = useState<string | null>(null);
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);

  // Compute visits at Month 1, 36, 60 for hosting price comparison
  const hostingComparison = useMemo(() => {
    const sim = simulate(inputs);
    const m1 = sim.months.find((m) => m.m === 1);
    const m36 = sim.months.find((m) => m.m === 36);
    const m60 = sim.months.find((m) => m.m === 60);

    const m1Visits = m1?.visits ?? 0;
    const m36Visits = m36?.visits ?? 0;
    const m60Visits = m60?.visits ?? 0;

    const m1Total = sim.months.filter((m) => m.m >= 1 && m.m <= 1).reduce((a, m) => a + m.visits, 0);
    const m36Total = sim.months.filter((m) => m.m >= 1 && m.m <= 36).reduce((a, m) => a + m.visits, 0);
    const m60Total = sim.months.filter((m) => m.m >= 1 && m.m <= 60).reduce((a, m) => a + m.visits, 0);

    const renderM1 = hostingUsd({ ...inputs, useCloudflare: false }, m1Visits, m1Total);
    const renderM36 = hostingUsd({ ...inputs, useCloudflare: false }, m36Visits, m36Total);
    const renderM60 = hostingUsd({ ...inputs, useCloudflare: false }, m60Visits, m60Total);

    const cfM1 = hostingUsd({ ...inputs, useCloudflare: true }, m1Visits, m1Total);
    const cfM36 = hostingUsd({ ...inputs, useCloudflare: true }, m36Visits, m36Total);
    const cfM60 = hostingUsd({ ...inputs, useCloudflare: true }, m60Visits, m60Total);

    return [
      {
        month: 1,
        visits: m1Visits,
        renderUsd: renderM1,
        renderRm: renderM1 * inputs.usdRate,
        cfUsd: cfM1,
        cfRm: cfM1 * inputs.usdRate,
      },
      {
        month: 36,
        visits: m36Visits,
        renderUsd: renderM36,
        renderRm: renderM36 * inputs.usdRate,
        cfUsd: cfM36,
        cfRm: cfM36 * inputs.usdRate,
      },
      {
        month: 60,
        visits: m60Visits,
        renderUsd: renderM60,
        renderRm: renderM60 * inputs.usdRate,
        cfUsd: cfM60,
        cfRm: cfM60 * inputs.usdRate,
      },
    ];
  }, [inputs]);

  const handleFieldChange = (key: keyof Inputs, rawValue: number, recordHistory = true) => {
    const lim = INPUT_LIMITS[key] || { min: 0, max: 1000000 };
    const clamped = Math.max(lim.min, Math.min(lim.max, rawValue));

    // Basic & Advanced mutual balancing rule:
    if (key === 'basicSharePct') {
      const split = computeShareSplit(clamped);
      if (onChangeMultipleInputs) {
        onChangeMultipleInputs(split, recordHistory);
      } else {
        onChangeInput('basicSharePct', split.basicSharePct, recordHistory);
        onChangeInput('advancedSharePct', split.advancedSharePct, false);
      }
      return;
    }

    if (key === 'advancedSharePct') {
      const split = computeShareSplit(100 - clamped);
      if (onChangeMultipleInputs) {
        onChangeMultipleInputs({ basicSharePct: split.basicSharePct, advancedSharePct: split.advancedSharePct }, recordHistory);
      } else {
        onChangeInput('advancedSharePct', split.advancedSharePct, recordHistory);
        onChangeInput('basicSharePct', split.basicSharePct, false);
      }
      return;
    }

    if (onChangeMultipleInputs) {
      onChangeMultipleInputs({ [key]: clamped }, recordHistory);
    } else {
      onChangeInput(key, clamped, recordHistory);
    }
  };

  const handleSetSource = (key: keyof Inputs, source: AssumptionSource) => {
    const curMeta = metadata[key] || { source: 'Estimate', note: '' };
    onUpdateMetadata(key, { ...curMeta, source });
  };

  const handleSetNote = (key: keyof Inputs, note: string) => {
    const curMeta = metadata[key] || { source: 'Estimate', note: '' };
    onUpdateMetadata(key, { ...curMeta, note });
  };

  return (
    <section id="assumptions" className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-6">
        {/* Header with Undo and Reset */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Set the Assumptions & Evidentiary Source
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Adjust parameters across all 15 operational groups. Mark each input as an Estimate, Quote received, or Pilot result with reference notes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-semibold rounded-lg border transition-colors min-h-[44px] ${
                canUndo
                  ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  : 'bg-slate-100 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-4 h-4" />
              <span>Undo edit</span>
            </button>

            <button
              onClick={onResetToBase}
              className="flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset to base case</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/60 rounded-xl overflow-x-auto">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-2 text-[13px] font-medium rounded-lg whitespace-nowrap transition-colors min-h-[40px] ${
              activeCategory === 'all'
                ? 'bg-[#112D4E] text-[#F9F7F7] dark:bg-[#3F72AF] dark:text-white shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All 15 Groups
          </button>
          {INPUT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-2 text-[13px] font-medium rounded-lg whitespace-nowrap transition-colors min-h-[40px] ${
                activeCategory === cat.id
                  ? 'bg-[#112D4E] text-[#F9F7F7] dark:bg-[#3F72AF] dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>

        {/* 15 Input Groups */}
        <div className="space-y-8">
          {INPUT_CATEGORIES.map((category) => {
            if (activeCategory !== 'all' && activeCategory !== category.id) return null;

            return (
              <div
                key={category.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-6"
              >
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-slate-100">
                    {category.title}
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {category.description}
                  </p>
                </div>

                {/* Grid of Inputs */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Numeric Fields */}
                  {category.fields.map((field) => {
                    const curValue = inputs[field.key] as number;
                    const isHelpOpen = openHelpKey === field.key;
                    const meta = metadata[field.key] || { source: 'Estimate', note: '' };
                    const isNoteOpen = openNoteKey === field.key || meta.note.length > 0;

                    return (
                      <div
                        key={field.key}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/60 space-y-2.5"
                      >
                        {/* Group qualified title & Label */}
                        <div className="flex items-center justify-between text-[13px] font-medium text-slate-700 dark:text-slate-300">
                          <label htmlFor={`input-${field.key}`} className="flex flex-col cursor-pointer">
                            <span className="text-[13px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                              {field.groupTitle}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{field.label}</span>
                          </label>
                          <div className="flex items-center gap-1 self-start">
                            <span className="text-[13px] font-mono text-slate-400">
                              [{field.min} - {field.max}{field.unit ? ` ${field.unit}` : ''}]
                            </span>
                            <button
                              type="button"
                              onClick={() => setOpenHelpKey(isHelpOpen ? null : field.key)}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded min-w-[28px] min-h-[28px] flex items-center justify-center"
                              title="Toggle help notes"
                              aria-label={`Help for ${field.label}`}
                            >
                              <HelpCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Number Box with Unit Adornment */}
                        <div className="relative flex rounded-lg shadow-2xs">
                          {field.unit === 'RM' && (
                            <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[13px] font-semibold">
                              RM
                            </span>
                          )}
                          <NumberBox
                            id={`input-${field.key}`}
                            field={field}
                            value={curValue}
                            onCommit={(v) => handleFieldChange(field.key, v, true)}
                          />
                          {field.unit === '%' && (
                            <span className="inline-flex items-center px-3 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[13px] font-semibold">
                              %
                            </span>
                          )}
                        </div>

                        {/* Synchronized Slider with 44px touch target */}
                        <div className="py-1 min-h-[44px] flex items-center">
                          <input
                            type="range"
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            value={curValue}
                            onPointerDown={() => onSnapshotHistory?.()}
                            onChange={(e) => handleFieldChange(field.key, parseFloat(e.target.value), false)}
                            className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#3F72AF] dark:accent-[#7FA8D9] min-h-[44px]"
                            aria-label={`Slider for ${field.label}`}
                          />
                        </div>

                        {/* Help Text */}
                        {isHelpOpen && (
                          <div className="text-[13px] text-[#112D4E] dark:text-[#DBE2EF] bg-[#DBE2EF]/60 dark:bg-[#112D4E]/60 p-2 rounded border border-[#3F72AF]/30 dark:border-[#3F72AF]/50 leading-tight">
                            {field.helpText}
                          </div>
                        )}

                        {/* Source Mark Selector */}
                        <div className="pt-1.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <Tag className="w-3 h-3" />
                              <span>Source:</span>
                            </span>
                            <div className="flex items-center gap-1">
                              {SOURCE_OPTIONS.map((opt) => {
                                const isSelected = meta.source === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleSetSource(field.key, opt.id)}
                                    className={`px-2 py-0.5 text-[13px] font-semibold rounded border transition-colors ${
                                      isSelected
                                        ? opt.activeClass
                                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Reference note text field */}
                          {isNoteOpen ? (
                            <input
                              type="text"
                              value={meta.note}
                              placeholder="Add clinical quote / reference notes..."
                              onChange={(e) => handleSetNote(field.key, e.target.value)}
                              className="w-full text-[13px] px-2 py-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-[#3F72AF]"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setOpenNoteKey(field.key)}
                              className="text-[13px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 underline"
                            >
                              + Add reference note
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Choice Fields */}
                  {category.choices?.map((choice) => {
                    const curValue = inputs[choice.key];
                    const meta = metadata[choice.key] || { source: 'Estimate', note: '' };

                    return (
                      <div
                        key={choice.key}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/60 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-1">
                          <span className="text-[13px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                            {choice.groupTitle}
                          </span>
                          <h4 className="font-semibold text-[13px] text-slate-900 dark:text-slate-100">
                            {choice.label}
                          </h4>
                          {choice.helpText && (
                            <p className="text-[13px] text-slate-500 dark:text-slate-400">
                              {choice.helpText}
                            </p>
                          )}
                        </div>

                        {/* Choice Segmented Switch (2 or 3 choices) */}
                        <div className={`grid ${choice.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg`}>
                          {choice.options.map((opt) => {
                            const isSelected = curValue === opt.value;
                            return (
                              <button
                                key={String(opt.value)}
                                type="button"
                                onClick={() => onChangeInput(choice.key, opt.value as any)}
                                className={`py-1.5 px-2 text-[13px] font-semibold rounded-md transition-all flex items-center justify-center gap-1 min-h-[36px] text-center ${
                                  isSelected
                                    ? 'bg-[#112D4E] text-white shadow-xs dark:bg-[#7FA8D9] dark:text-[#0B1A2E]'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                <span className="line-clamp-2">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Source Tag */}
                        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                          <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Tag className="w-3 h-3" />
                            <span>Source:</span>
                          </span>
                          <div className="flex items-center gap-1">
                            {SOURCE_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSetSource(choice.key, opt.id)}
                                className={`px-2 py-0.5 text-[13px] font-semibold rounded border transition-colors ${
                                  meta.source === opt.id
                                    ? opt.activeClass
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Hosting Price Comparison Card under Hosting group */}
                {category.id === 'hosting' && (
                  <div className="mt-6 p-4 rounded-xl border border-[#DBE2EF] dark:border-[#3F72AF]/40 bg-[#DBE2EF]/30 dark:bg-[#112D4E]/30 space-y-3">
                    <div className="flex items-center gap-2">
                      <Server className="w-4 h-4 text-[#3F72AF] dark:text-[#7FA8D9]" />
                      <h4 className="font-heading font-bold text-sm text-[#112D4E] dark:text-[#F9F7F7]">
                        Published Infrastructure Cost Comparison (Render vs Cloudflare)
                      </h4>
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300">
                      Monthly hosting bills under published pricing (Render container services + managed Postgres vs Cloudflare Workers + R2 + D1/Hyperdrive), including {inputs.otherSoftwareUsd} USD other software.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      {hostingComparison.map((hc) => (
                        <div
                          key={hc.month}
                          className="bg-white dark:bg-slate-900 border border-[#DBE2EF] dark:border-slate-800 rounded-lg p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-[13px] border-b border-slate-100 dark:border-slate-800 pb-1 font-semibold text-slate-700 dark:text-slate-300">
                            <span>Month {hc.month}</span>
                            <span className="text-slate-500 font-mono text-[13px]">{Math.round(hc.visits)} visits</span>
                          </div>
                          <div className="text-[13px] space-y-1 font-mono">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 font-sans">Render:</span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                ${hc.renderUsd.toFixed(1)} <span className="text-slate-400">({formatRM(hc.renderRm)})</span>
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 font-sans">Cloudflare:</span>
                              <span className="font-semibold text-[#3F72AF] dark:text-[#7FA8D9]">
                                ${hc.cfUsd.toFixed(1)} <span className="text-[#3F72AF]/80 dark:text-[#7FA8D9]/80">({formatRM(hc.cfRm)})</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
