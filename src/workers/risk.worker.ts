import { runRiskSimulation } from '../utils/risk.ts';
import { Inputs } from '../engine.ts';

export interface RiskWorkerRequest {
  id: number;
  inputs: Inputs;
  multiplier: number;
  count: number;
}

export interface RiskWorkerResponse {
  id: number;
  result: ReturnType<typeof runRiskSimulation>;
}

self.onmessage = (e: MessageEvent<RiskWorkerRequest>) => {
  const { id, inputs, multiplier, count } = e.data;
  try {
    const result = runRiskSimulation(inputs, multiplier, count);
    self.postMessage({ id, result } as RiskWorkerResponse);
  } catch (err) {
    // If anything fails in worker execution, return null
    self.postMessage({ id, error: String(err) });
  }
};
