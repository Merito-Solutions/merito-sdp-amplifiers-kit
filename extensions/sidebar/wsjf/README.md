# WSJF

A sidebar plugin for OpenText Core Software Delivery Platform (SDP) that shows a feature's Weighted
Shortest Job First (WSJF) score and lets you update its job size. Open it next to a single feature in
the Backlog or Team backlog grid.

## The panel

- The score card shows **WSJF = cost of delay ÷ job size**, rounded to one decimal.
- Cost of delay is business value + time criticality + risk reduction or opportunity enablement
  (RR | OE). Unset inputs count as zero. Without any of them, or without a job size, the panel says what's
  missing instead of a score.
- If SDP stores a different WSJF score for the feature, the panel shows it too.
- Enter a whole job size from 1 to 100 and click **Update job size**. The panel saves it, asks SDP to
  refresh the feature in the grid (`octane_refresh_entity`) and reloads. If the save fails, it says why
  and nothing changes.

## Credits

Inspired by OpenText's [`external_panel_wsjf`](https://github.com/MicroFocus/octane-external-actions-examples/tree/main/external_panel_wsjf) example in
[octane-external-actions-examples](https://github.com/MicroFocus/octane-external-actions-examples). This plugin was written from scratch on the kit's
[Amplifier SDK](../../../packages/sdk) and Merito theme. No OpenText code was copied.

## Develop

```sh
pnpm --dir extensions/sidebar/wsjf test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/wsjf bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=wsjf-readme).
