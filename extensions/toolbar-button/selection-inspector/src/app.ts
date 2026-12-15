import type { AmplifierContext, Bridge } from '@merito-sdp-amplifiers/sdk';
import { parseContext } from '@merito-sdp-amplifiers/sdk';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A short description of what the button acts on, such as "3 selected story items". */
export function describeSelection(context: AmplifierContext): string {
  const type = context.entityType ?? 'work_item';
  if (context.allSelected) return `All ${type} items in the list`;
  const count = context.entityIds.length;
  return count === 0 ? 'Nothing selected' : `${count} selected ${type} item(s)`;
}

/** Renders what the button received from SDP, with a button that finishes the action. */
export function render(context: AmplifierContext): string {
  const rows: [string, string | undefined][] = [
    ['Selection', describeSelection(context)],
    ['IDs', context.entityIds.join(', ') || 'None'],
    ['Selection capped', String(context.selectionCapped)],
    ['Opened in', context.dialogId === undefined ? 'A new tab' : 'A dialog'],
    ['Workspace', context.workspace],
    ['User', context.userLogin],
  ];
  const list = rows
    .map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value ?? 'Not provided')}</dd>`)
    .join('');
  return `<h1>Selection Inspector</h1><dl>${list}</dl><button id="done" type="button">Done</button>`;
}

export interface AppOptions {
  /** Where the button's page renders. */
  readonly root: { innerHTML: string };
  /** The page's URL, which carries SDP's tokens. */
  readonly url: string;
  /** Sends events to SDP. */
  readonly bridge: Bridge;
  /** Closes the page when it was opened in a new tab. */
  readonly closeTab: () => void;
}

export interface App {
  /** Finishes the action: refreshes what SDP shows, then closes the dialog or tab. */
  finish(): void;
}

/** Renders the button's page. In a dialog, it also sets the dialog title. */
export function startApp({ root, url, bridge, closeTab }: AppOptions): App {
  let context: AmplifierContext;
  try {
    context = parseContext(url);
  } catch (error) {
    bridge.reportError(`Selection Inspector failed to start: ${String(error)}`);
    throw error;
  }
  root.innerHTML = render(context);
  const inDialog = context.dialogId !== undefined;
  if (inDialog) bridge.setDialogTitle(`Selection Inspector: ${describeSelection(context)}`);

  return {
    finish() {
      if (inDialog) {
        bridge.closeDialog(true);
        return;
      }
      if (context.entityType && context.entityIds.length > 0) {
        bridge.refreshEntity(context.entityType, context.entityIds);
      }
      closeTab();
    },
  };
}
