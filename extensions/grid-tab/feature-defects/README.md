# Feature Defects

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
pnpm --dir extensions/grid-tab/feature-defects test     # or pnpm test from the repo root
```

## Deploy to SDP

`.github/scripts/bundle-extensions.sh` packages this plugin as `bundles/grid-tab-feature-defects.zip`, and CI publishes
it in the `extension-bundles` artifact. A shared space admin deploys it as an SDP external action, which is
a technical preview. OpenText's [external actions documentation](https://admhelp.microfocus.com/valueedge/en/latest/Online/Content/AdminGuide/external-actions-overview.htm) has the current steps.

Want help deploying or tailoring this plugin? [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
