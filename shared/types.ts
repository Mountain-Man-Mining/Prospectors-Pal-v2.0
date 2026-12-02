export type VisualMatch = 'strong' | 'partial' | 'weak';

export interface ModelCandidate {
  id: string; // a MINERALS id, or "other"
  name: string;
  visual: VisualMatch;
  evidence: string; // what in the photo supports it
}

export interface ModelResult {
  status: 'ok' | 'not_rock' | 'bad_photo';
  photoQuality: 'good' | 'fair' | 'poor';
  photoTip: string; // how to take a better photo ('' if none)
  candidates: ModelCandidate[]; // best first, max 3
  summary: string; // one or two plain sentences
}

export interface UsageInfo {
  month: string; // YYYY-MM (UTC)
  spentUsd: number;
  limitUsd: number;
  remainingUsd: number;
  scansLeftEstimate: number;
  resetsOn: string; // ISO date
}

export interface IdentifyResponse {
  result: ModelResult;
  usage: UsageInfo;
}

export interface ApiError {
  error: string;
  code: 'limit_reached' | 'busy' | 'bad_request' | 'unauthorized' | 'upstream' | 'service_cap' | 'rate_limited';
  usage?: UsageInfo;
}
