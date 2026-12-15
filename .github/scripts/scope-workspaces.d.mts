export function workspaceSetting(env?: Record<string, string | undefined>, envFile?: string): string | undefined;
export function parseWorkspaces(value: string | undefined): number[];
export function scopeConfiguration<T extends { name?: string; exclude_workspaces?: unknown }>(
  config: T,
  workspaces: number[],
): T & { workspaces?: number[] };
