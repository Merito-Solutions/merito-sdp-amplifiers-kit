export interface PluginCheck {
  kind: string;
  file: string;
  parked: boolean;
  problems: string[];
}
export function checkFile(kind: string, file: string, expectedName?: string): string[];
export function checkAll(base?: string): PluginCheck[];
