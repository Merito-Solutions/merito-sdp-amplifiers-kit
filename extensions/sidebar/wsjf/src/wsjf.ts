import type { RestClient } from '@merito-sdp-amplifiers/sdk';

/** A feature's WSJF inputs. Each may be unset. */
export interface WsjfFeature {
  readonly id: string;
  readonly name: string;
  readonly businessValue: number | undefined;
  readonly timeCriticality: number | undefined;
  readonly rroe: number | undefined;
  readonly jobSize: number | undefined;
  /** The WSJF score SDP stores, when it has one. */
  readonly sdpScore: number | undefined;
}

export const FIELDS = [
  'name',
  'business_value',
  'time_criticality',
  'rroe',
  'job_size',
  'wsjf_score',
];

type Value = number | string | { name?: string | null } | null | undefined;

interface FeatureResponse {
  id: string | number;
  name?: string | null;
  business_value?: Value;
  time_criticality?: Value;
  rroe?: Value;
  job_size?: Value;
  wsjf_score?: Value;
}

/** Reads a WSJF field that SDP may return as a number, a numeric string or a list value. */
export function toNumber(value: Value): number | undefined {
  const raw = typeof value === 'object' && value !== null ? value.name : value;
  if (raw === null || raw === undefined || raw === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

export function isEntityId(id: string): boolean {
  return /^\d+$/.test(id);
}

/** Cost of delay: business value + time criticality + risk reduction / opportunity enablement. */
export function costOfDelay(f: WsjfFeature): number | undefined {
  const parts = [f.businessValue, f.timeCriticality, f.rroe];
  return parts.every((p) => p === undefined)
    ? undefined
    : parts.reduce<number>((a, p) => a + (p ?? 0), 0);
}

/** WSJF = cost of delay / job size, rounded to one decimal; undefined without both. */
export function wsjf(f: WsjfFeature): number | undefined {
  const cod = costOfDelay(f);
  if (cod === undefined || !f.jobSize) return undefined;
  return Math.round((cod / f.jobSize) * 10) / 10;
}

/** Parses a job size typed by the user: a whole number from 1 to 100, or an error message. */
export function parseJobSize(text: string): number | string {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return 'Enter the job size as a whole number.';
  const n = Number(trimmed);
  return n >= 1 && n <= 100 ? n : 'Job size must be between 1 and 100.';
}

export async function loadFeature(api: RestClient, id: string): Promise<WsjfFeature> {
  if (!isEntityId(id)) throw new Error(`"${id}" is not a feature ID`);
  const f = await api.get<FeatureResponse>(`features/${id}`, { fields: FIELDS });
  return {
    id: String(f.id),
    name: f.name ?? `Feature ${f.id}`,
    businessValue: toNumber(f.business_value),
    timeCriticality: toNumber(f.time_criticality),
    rroe: toNumber(f.rroe),
    jobSize: toNumber(f.job_size),
    sdpScore: toNumber(f.wsjf_score),
  };
}

export async function saveJobSize(api: RestClient, id: string, jobSize: number): Promise<void> {
  if (!isEntityId(id)) throw new Error(`"${id}" is not a feature ID`);
  await api.put(`features/${id}`, { job_size: jobSize });
}
