# Amplifier SDK

Shared building blocks for every Merito SDP Amplifier. Each extension bundles the SDK with Vite, so the
package exports its TypeScript sources directly.

## Context from URL tokens

SDP passes context to an Amplifier by replacing tokens in its URL. Put stable values in the query string
and selection values in the hash, naming each parameter after its token:

```text
{bundle_url}/my-amplifier/index.html?shared_space={shared_space}&workspace={workspace}&octane_url={octane_url}&xsrf_token={xsrf_token}#entity_ids={entity_ids}&entity_type={entity_type}&query={query}&all_selected={all_selected}
```

```ts
import { onContextChange, parseContext } from '@merito-sdp-amplifiers/sdk';

let context = parseContext(); // reads window.location
onContextChange((next) => {
  context = next; // the user selected other entities; no reload needed
});

if (context.selectionCapped) {
  // entityIds holds at most 500 IDs: read the full selection with context.query
}
```

## Events to SDP

`createBridge(context)` posts SDP's documented events to the parent window, with the `shared_space` and
`workspace` SDP needs to accept them:

```ts
import { createBridge, parseContext } from '@merito-sdp-amplifiers/sdk';

const context = parseContext();
const sdp = createBridge(context);

sdp.refreshEntity('work_item', ['1003']); // reload a story after changing it
sdp.displayEntity('work_item', '1050'); // open an entity's details
const saved = await sdp.readSettings(); // settings stored for this panel
```

Two payloads aren't fully documented by OpenText and will be confirmed on a live tenant: `selectEntity`
sends both `entity_id` and `entity_ids`, and `reportError` sends `{ message }`.

## Extension kinds

`EXTENSION_KINDS` lists the five SDP extension types, with display names in `EXTENSION_KIND_LABELS`.

## Coming next (feature F4)

A REST client that sends SDP's XSRF header, and a create-plugin
template with a mocked-parent test harness.
