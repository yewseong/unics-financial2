import React, { useState } from 'react';
import { Inputs } from '../engine.ts';
import { INPUT_CATEGORIES } from '../constants/presets.ts';
import { AssumptionsMetadataMap, AssumptionSource } from '../types.ts';
import { RotateCcw, Undo2, HelpCircle, FileCheck, Tag, MessageSquare } from 'lucide-react';

interface AssumptionsFormProps {
  inputs: Inputs;
  metadata: AssumptionsMetadataMap;
  onChangeInput: (key: keyof Inputs, value: number | boolean) => void;
  onUpdateMetadata: (key: keyof Inputs, meta: { source: AssumptionSource; note: string }) => void;
  onResetToBase: () => void;
  onUndo: () => void;
  canUndo: boolean;
}

const SOURCE_OPTIONS: { id: AssumptionSource; label: string; activeClass: string }[] = [
  { id: 'Estimate', label: 'Estimate', activeClass: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-800' },
  { id: 'Quote received', label: 'Quote', activeClass: 'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950/80 dark:text-blue-200 dark:border-blue-800' },
  { id: 'Pilot result', label: 'Pilot', activeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-800' },
];

export const AssumptionsForm: React.FC<AssumptionsFormProps> = ({
  inputs,
  metadata,
  onChangeInput,
  onUpdateMetadata,
  onResetToBase,
  onUndo,
  canUndo,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openHelpKey, setOpenHelpKey] = useState<string | null>(null);
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);

  // Specialist share calculation
  const specialistSharePct = Math.max(0, 100 - inputs.basicSharePct - inputs.advancedSharePct);

  const handleFieldChange = (key: keyof Inputs, rawValue: number) => {
    // Basic & Advanced mutual balancing rule:
    if (key === 'basicSharePct') {
      const clampedBasic = Math.max(0, Math.min(100, rawValue));
      onChangeInput('basicSharePct', clampedBasic);
      if (clampedBasic + inputs.advancedSharePct > 100) {
        onChangeInput('advancedSharePct', 100 - clampedBasic);
      }
      return;
    }

    if (key === 'advancedSharePct') {
      const clampedAdvanced = Math.max(0, Math.min(100, rawValue));
      onChangeInput('advancedSharePct', clampedAdvanced);
      if (inputs.basicSharePct + clampedAdvanced > 100) {
        onChangeInput('basicSharePct', 100 - clampedAdvanced);
      }
      return;
    }

    onChangeInput(key, rawValue);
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
              Adjust parameters and mark every input as an Estimate, Quote received, or Pilot result with reference notes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors min-h-[44px] ${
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
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset to base case</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills / Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/60 rounded-xl overflow-x-auto">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-colors min-h-[40px] ${
              activeCategory === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Categories
          </button>
          {INPUT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-colors min-h-[40px] ${
                activeCategory === cat.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>

        {/* Input Groups */}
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
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {category.description}
                  </p>
                </div>

                {/* Grid of Inputs */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                        {/* Label + Help trigger */}
                        <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                          <label htmlFor={`input-${field.key}`} className="flex items-center gap-1.5 cursor-pointer">
                            <span className="font-semibold">{field.label}</span>
                          </label>
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] font-mono text-slate-400">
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
                            <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                              RM
                            </span>
                          )}
                          <input
                            id={`input-${field.key}`}
                            type="number"
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            value={curValue}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              if (!isNaN(v)) {
                                handleFieldChange(field.key, v);
                              }
                            }}
                            className={`block w-full py-2 px-3 text-sm font-mono font-medium text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:ring-2 focus:ring-[#00463C] dark:focus:ring-[#E6F5C8] focus:border-transparent outline-none transition-all ${
                              field.unit === 'RM' ? 'rounded-r-lg' : field.unit === '%' ? 'rounded-l-lg' : 'rounded-lg'
                            }`}
                          />
                          {field.unit === '%' && (
                            <span className="inline-flex items-center px-3 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                              %
                            </span>
                          )}
                        </div>

                        {/* Synchronized Slider with 44px touch target */}
                        <div className="py-0.5">
                          <input
                            type="range"
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            value={curValue}
                            onChange={(e) => handleFieldChange(field.key, parseFloat(e.target.value))}
                            className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#00463C] dark:accent-[#E6F5C8]"
                            aria-label={`Slider for ${field.label}`}
                          />
                        </div>

                        {/* Help Text */}
                        {isHelpOpen && (
                          <div className="text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-2 rounded border border-emerald-200 dark:border-emerald-800/60 leading-tight">
                            {field.helpText}
                          </div>
                        )}

                        {/* Source Mark Selector (Estimate / Quote / Pilot) */}
                        <div className="pt-1.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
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
                                    className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors ${
                                      isSelected
                                        ? opt.activeClass
                                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Short Note input */}
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              placeholder="Add rationale/quote note..."
                              value={meta.note}
                              onChange={(e) => handleSetNote(field.key, e.target.value)}
                              className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 placeholder:text-slate-400 outline-none focus:border-emerald-600"
                            />
                          </div>
                        </div>

                      </div>
                    );
                  })}
                </div>

                {/* Special 3-Tier Distribution Visualization in Prices group */}
                {category.id === 'prices' && (
                  <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Follow-up Tiers Split (Specialist is remainder: {specialistSharePct}%)</span>
                      <span className="text-[11px] text-slate-500">Must total 100%</span>
                    </div>

                    {/* Progress Bar Split */}
                    <div className="h-4 w-full bg-slate-200 dark:bg-slate-700 rounded-md overflow-hidden flex font-mono text-[10px] font-bold text-white text-center leading-4">
                      <div
                        className="bg-emerald-700 transition-all"
                        style={{ width: `${inputs.basicSharePct}%` }}
                        title={`Basic: ${inputs.basicSharePct}%`}
                      >
                        {inputs.basicSharePct >= 15 ? `Basic ${inputs.basicSharePct}%` : ''}
                      </div>
                      <div
                        className="bg-emerald-500 transition-all"
                        style={{ width: `${inputs.advancedSharePct}%` }}
                        title={`Advanced: ${inputs.advancedSharePct}%`}
                      >
                        {inputs.advancedSharePct >= 15 ? `Adv ${inputs.advancedSharePct}%` : ''}
                      </div>
                      <div
                        className="bg-teal-600 transition-all"
                        style={{ width: `${specialistSharePct}%` }}
                        title={`Specialist: ${specialistSharePct}%`}
                      >
                        {specialistSharePct >= 15 ? `Spec ${specialistSharePct}%` : ''}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Basic ({inputs.basicSharePct}%)</span>
                      <span>Advanced ({inputs.advancedSharePct}%)</span>
                      <span>Specialist ({specialistSharePct}%)</span>
                    </div>
                  </div>
                )}

                {/* Two Options in Prices Group */}
                {category.id === 'prices' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    {/* Option 1: bookingFeeOnTop */}
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          RM50 Booking Fee Treatment
                        </span>
                        <div className="flex items-center gap-1">
                          {SOURCE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSetSource('bookingFeeOnTop', opt.id)}
                              className={`px-1.5 py-0.5 text-[9px] font-semibold rounded border transition-colors ${
                                metadata.bookingFeeOnTop?.source === opt.id
                                  ? opt.activeClass
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Spec base case credits the RM50 upfront booking fee against patient bill.
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onChangeInput('bookingFeeOnTop', false)}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center min-h-[44px] flex items-center justify-center ${
                            !inputs.bookingFeeOnTop
                              ? 'bg-[#00463C] text-white border-[#00463C] dark:bg-[#E6F5C8] dark:text-[#00463C] dark:border-[#E6F5C8] font-bold shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Credited against bill
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeInput('bookingFeeOnTop', true)}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center min-h-[44px] flex items-center justify-center ${
                            inputs.bookingFeeOnTop
                              ? 'bg-[#00463C] text-white border-[#00463C] dark:bg-[#E6F5C8] dark:text-[#00463C] dark:border-[#E6F5C8] font-bold shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Charged on top
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Booking deposit note..."
                        value={metadata.bookingFeeOnTop?.note || ''}
                        onChange={(e) => handleSetNote('bookingFeeOnTop', e.target.value)}
                        className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 outline-none"
                      />
                    </div>

                    {/* Option 2: chargeOnConsumables */}
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Admin Charge on Consumables
                        </span>
                        <div className="flex items-center gap-1">
                          {SOURCE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSetSource('chargeOnConsumables', opt.id)}
                              className={`px-1.5 py-0.5 text-[9px] font-semibold rounded border transition-colors ${
                                metadata.chargeOnConsumables?.source === opt.id
                                  ? opt.activeClass
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Apply the platform admin charge % to dressings and wound products.
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onChangeInput('chargeOnConsumables', false)}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center min-h-[44px] flex items-center justify-center ${
                            !inputs.chargeOnConsumables
                              ? 'bg-[#00463C] text-white border-[#00463C] dark:bg-[#E6F5C8] dark:text-[#00463C] dark:border-[#E6F5C8] font-bold shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          No (Service fee only)
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeInput('chargeOnConsumables', true)}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center min-h-[44px] flex items-center justify-center ${
                            inputs.chargeOnConsumables
                              ? 'bg-[#00463C] text-white border-[#00463C] dark:bg-[#E6F5C8] dark:text-[#00463C] dark:border-[#E6F5C8] font-bold shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          Yes (Charge on supplies)
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Commission on supplies note..."
                        value={metadata.chargeOnConsumables?.note || ''}
                        onChange={(e) => handleSetNote('chargeOnConsumables', e.target.value)}
                        className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 outline-none"
                      />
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
