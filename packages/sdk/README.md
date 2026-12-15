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

`createBridge(context)` posts SDP's documented events to SDP, with the `shared_space` and `workspace` SDP
needs to accept them. It posts to `window.parent` from a side panel or dialog, and to `window.opener` from a
toolbar button that opens its page in a new tab (`sdpWindow(context)` makes that choice):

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

## REST API

`restClientFromContext(context)` calls SDP's REST API with the user's session. It adds the `XSRF-HEADER`
header (from the `{xsrf_token}` token) to writes, never to reads, and throws `SdpRestError` with SDP's
status and error code:

```ts
import { restClientFromContext } from '@merito-sdp-amplifiers/sdk';

const api = restClientFromContext(context);
const story = await api.get('stories/1001', { fields: ['id', 'name', 'phase'] });
await api.put('stories/1001', { story_points: 5 });
sdp.refreshEntity('work_item', ['1001']); // show the change in SDP
```

Add `xsrf_token={xsrf_token}` to the action URL's query string to enable writes.

SDP can show a plugin that's set to one work item subtype, such as `story`, on other work items too.
`expectSubtype` runs a read and, if it answers HTTP 404, checks the item's subtype. When the subtype is
different, it throws `WrongSubtypeError`, so the plugin can say what it works with instead of showing an
error:

```ts
import { expectSubtype, subtypeLabel, WrongSubtypeError } from '@merito-sdp-amplifiers/sdk';

try {
  const story = await expectSubtype(api, id, 'story', () => api.get(`stories/${id}`));
} catch (error) {
  if (error instanceof WrongSubtypeError) show(`Item ${id} is ${subtypeLabel(error.subtype)}.`);
}
```

## Scripted widgets

A dashboard widget talks to SDP through `createWidgetBridge(context)`, which adds the widget's `panel_id`
(SDP passes it in the URL) to every message, as OpenText's help for custom widgets requires:

```ts
import { createWidgetBridge, parseContext } from '@merito-sdp-amplifiers/sdk';

const widget = createWidgetBridge(parseContext());
const config = await widget.readConfiguration(); // {} on first use
widget.updateConfiguration({ data: { entity_type: 'work_item', subtypes: ['defect'] } });
const filter = await widget.showFilterDialog({ filterId: 'main', entityType: 'work_item' });
const query = await widget.convertFilterToQuery('main', filter, 'work_item');
widget.displayEntityList({ entityType: 'work_item', subtypes: ['defect'], query });
const [color] = await widget.getEntityColors([{ entityType: 'phase', entityId: '1001' }]);
widget.onConfiguration((next) => render(next)); // configurations SDP sends later
```

The help doesn't say whether replies echo `panel_id` or `filter_id`, so each request resolves on the first
reply of its type. Don't send two requests of the same type at once.

## Checking action configurations

Grid tabs and Aviator chips need no page: they are configuration only. `validateGridTab(config)` and
`validateAviatorChip(config)` check an `action-configuration.json` against the rules in OpenText's help and
return a list of problems, empty when the file follows them:

```ts
import { validateGridTab } from '@merito-sdp-amplifiers/sdk';

expect(validateGridTab(config)).toEqual([]); // e.g. ['list views need mode.modules']
```

For grid tabs it checks the views, `mode.name` (`entity_list`), the modules, `entity_type` for details
views, the `display`, the `context_` tokens in `filter_by_context` and `default_values`, and `tab_index`.
For Aviator chips it checks `mode.name` (`aviator_chat`), that the prompt is in either `mode.prompt` (up to
1,500 characters) or a `.txt` file named by `url`, but not both, and `single_entity`. `bundleFile(url)`
gives the bundle path of a `{bundle_url}/...` file, so a test can check the prompt file exists.

## Extension kinds

`EXTENSION_KINDS` lists the five SDP extension types, with display names in `EXTENSION_KIND_LABELS`.

## Testing with a mocked SDP

`@merito-sdp-amplifiers/sdk/testing` stands in for SDP, so Amplifier tests need no tenant:

```ts
import { createBridge, onContextChange, restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';

const sdp = createMockSdp({ entityIds: ['1001'], entityType: 'work_item' });
const bridge = createBridge(sdp.context, sdp); // records messages in sdp.messages
onContextChange(render, sdp.window);
sdp.select(['1002', '1003']); // simulates a selection change

sdp.respond('GET', 'work_items/1001', { id: '1001', name: 'A story' });
const api = restClientFromContext(sdp.context, { fetch: sdp.fetch }); // requests in sdp.requests
sdp.reply('octane_widget_configuration', { config: {} }); // any message from SDP
```
