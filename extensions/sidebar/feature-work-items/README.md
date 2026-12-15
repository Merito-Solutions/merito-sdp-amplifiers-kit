# Feature Work Items

A sidebar plugin for OpenText Core Software Delivery Platform (SDP) that lists the stories, defects and
quality stories under the selected features. Open it next to the features in the Backlog or Team
backlog grid.

## The panel

- Select one or more features. The panel groups their child work items by feature, with a count at the
  top, each item's type, ID, name, phase and story points.
- Click an ID (a work item or the feature itself) to open it in SDP (`octane_display_entity`).
- Selecting other features reloads the panel without reopening it. **Refresh** reloads after edits.
- Up to 500 child work items load at once. The panel says when there are more.

## Credits

Inspired by OpenText's [`feature_work_items`](https://github.com/MicroFocus/octane-external-actions-examples/tree/main/feature_work_items) example in
[octane-external-actions-examples](https://github.com/MicroFocus/octane-external-actions-examples). This plugin was written from scratch on the kit's
[Amplifier SDK](../../../packages/sdk) and Merito theme. No OpenText code was copied.

## Develop

```sh
pnpm --dir extensions/sidebar/feature-work-items test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/feature-work-items bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=feature-work-items-readme).
