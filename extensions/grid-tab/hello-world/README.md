# Hello World

A grid tab for OpenText Core Software Delivery Platform (SDP), from the Merito SDP Amplifiers Kit. Grid
tabs are configuration only: SDP draws the grid, so there's no page to build. This one adds a tab to each
feature's details with a grid of the feature's defects. Defects you add in the tab are linked to the
feature.

## Configure

`action-configuration.json` uses the keys OpenText documents for custom grid tabs:

- `views` and `entity_type`: `details` with `entity_type` shows the tab in those entities' details. For a
  tab in a module's list view, use `list` and set `mode.modules` (`quality`, `backlog`, `requirements` or
  `model_based_testing`).
- `mode.entity_type`: the entity types in the grid.
- `mode.filter_by_context`: matches grid rows to the context, with tokens such as `context_entity`,
  `context_release` and `context_sprint`.
- `mode.query`: a fixed REST query, such as `severity={id='list_node.severity.high'}`.
- `mode.default_values`: values for entities created in the tab.
- `mode.tab_index`: the tab's position, from 1.

The test checks the file against these rules with the SDK's `validateGridTab`:

```sh
pnpm --dir extensions/grid-tab/hello-world test     # or pnpm test from the repo root
```

## Deploy to SDP

1. Run `.github/scripts/bundle-extensions.sh` from the repo root. It writes
   `bundles/grid-tab-hello-world.zip`, which holds `action-configuration.json`. CI also publishes it as the
   `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**, or pastes the JSON into the editor.

External actions are a technical preview in SDP. For help with your own implementation, contact
[Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
