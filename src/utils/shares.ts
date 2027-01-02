/**
 * Synchronizes Basic and Advanced visit shares atomically.
 * Basic share + Advanced share = 100%.
 */
export function computeShareSplit(basicPct: number): { basicSharePct: number; advancedSharePct: number } {
  const clampedBasic = Math.max(0, Math.min(100, Math.round(basicPct)));
  return {
    basicSharePct: clampedBasic,
    advancedSharePct: 100 - clampedBasic,
  };
}
