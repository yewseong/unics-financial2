/**
 * Currency and numbers formatting for UNICSMED Simulator
 * Adheres strictly to:
 * - Malaysian ringgit: RM1,234, RM123k or RM1.23m
 * - True minus sign before RM for negatives: −RM1,234
 * - Plain English without financial jargon (no NPV, LTV, CAC, EBITDA)
 */

const TRUE_MINUS = '\u2212';

export function formatRM(val: number | null | undefined, options?: { compact?: boolean; precision?: number }): string {
  if (val === null || val === undefined || isNaN(val) || !isFinite(val)) return 'n/a';

  const isNeg = val < -0.0001;
  const absVal = Math.abs(val);
  const prefix = isNeg ? `${TRUE_MINUS}RM` : 'RM';

  if (options?.compact) {
    if (absVal >= 1_000_000) {
      const formatted = (absVal / 1_000_000).toFixed(options.precision ?? (absVal >= 10_000_000 ? 1 : 2));
      return `${prefix}${formatted}m`;
    }
    if (absVal >= 1_000) {
      const formatted = (absVal / 1_000).toFixed(options.precision ?? (absVal >= 100_000 ? 0 : 1));
      return `${prefix}${formatted}k`;
    }
    return `${prefix}${Math.round(absVal)}`;
  }

  // Exact standard currency formatting
  if (options?.precision !== undefined) {
    return `${prefix}${absVal.toLocaleString('en-US', {
      minimumFractionDigits: options.precision,
      maximumFractionDigits: options.precision,
    })}`;
  }

  if (absVal === 0) {
    return `${prefix}0`;
  }

  // If decimal is small, round to whole ringgit unless < 10
  if (absVal >= 100) {
    return `${prefix}${Math.round(absVal).toLocaleString('en-US')}`;
  } else {
    return `${prefix}${absVal.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

export function formatNumber(val: number, precision: number = 0): string {
  if (isNaN(val) || val === null || val === undefined) return '0';
  const isNeg = val < 0;
  const absVal = Math.abs(val);
  const prefix = isNeg ? TRUE_MINUS : '';
  return `${prefix}${absVal.toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  })}`;
}

export function formatPct(val: number, precision: number = 1): string {
  if (isNaN(val) || val === null || val === undefined) return '0%';
  const isNeg = val < 0;
  const absVal = Math.abs(val);
  const prefix = isNeg ? TRUE_MINUS : '';
  // omit trailing .0 if integer
  const numStr = precision === 0 ? Math.round(absVal).toString() : absVal.toFixed(precision).replace(/\.0+$/, '');
  return `${prefix}${numStr}%`;
}

export function calculateChartTicks(min: number, max: number, targetCount = 5): number[] {
  const span = Math.max(1, max - min);
  const rawStep = span / targetCount;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let niceStep = magnitude;
  if (normalized < 1.5) niceStep = 1 * magnitude;
  else if (normalized < 3) niceStep = 2 * magnitude;
  else if (normalized < 7) niceStep = 5 * magnitude;
  else niceStep = 10 * magnitude;

  const start = Math.floor(min / niceStep) * niceStep;
  const end = Math.ceil(max / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let t = start; t <= end + niceStep * 0.5; t += niceStep) {
    ticks.push(Math.round(t));
  }
  if (!ticks.includes(0) && min <= 0 && max >= 0) {
    ticks.push(0);
    ticks.sort((a, b) => a - b);
  }
  return ticks;
}
