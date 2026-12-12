/**
 * The SDP external action types an Amplifier can be. Each kind has a folder under
 * extensions/<kind>/, and test classes start with the kind (docs/conventions/testing.md).
 */
export const EXTENSION_KINDS = [
  'sidebar',
  'toolbar-button',
  'grid-tab',
  'aviator-chip',
  'scripted-widget',
] as const;

export type ExtensionKind = (typeof EXTENSION_KINDS)[number];

/** Display names, as OpenText names the external action types. */
export const EXTENSION_KIND_LABELS: Readonly<Record<ExtensionKind, string>> = {
  sidebar: 'Sidebar Plugin',
  'toolbar-button': 'Toolbar Button',
  'grid-tab': 'Grid Tab',
  'aviator-chip': 'Aviator Chip',
  'scripted-widget': 'Scripted Widget',
};

/** Whether a string, such as a folder name, is a known extension kind. */
export function isExtensionKind(value: string): value is ExtensionKind {
  return (EXTENSION_KINDS as readonly string[]).includes(value);
}
