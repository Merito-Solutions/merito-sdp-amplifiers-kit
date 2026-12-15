# Events Reference

A sidebar plugin for OpenText Core Software Delivery Platform (SDP) for plugin developers: it shows every
URL token SDP passes to a sidebar and sends each event a sidebar can send, with a log of what happened.
Open it next to work items or tests in the Backlog or Team backlog grid.

## The panel

- **URL tokens**: shared space, workspace, user and email, SDP URL, panel ID, selection, query, and the
  release, sprint, milestone and program context. Tokens SDP didn't pass are marked.
- **Events to SDP**: one button per event, with what it does:
  `octane_refresh_entity`, `octane_refresh_list`, `octane_display_entity`, `octane_select_entity`,
  `octane_entity_was_added`, `octane_read_settings` and `octane_update_settings`. Buttons that act
  on the selection use the first selected entity and are disabled when nothing is selected.
- **Log**: each event sent, newest first, including the settings SDP replied with.
- Dialog events (`octane_set_dialog_title`, `octane_close_dialog`) only apply to toolbar buttons; see
  the [Selection Inspector](../../toolbar-button/selection-inspector).

## Credits

Inspired by OpenText's [`external-details`](https://github.com/MicroFocus/octane-external-actions-examples/tree/main/external-details) example in
[octane-external-actions-examples](https://github.com/MicroFocus/octane-external-actions-examples). This plugin was written from scratch on the kit's
[Amplifier SDK](../../../packages/sdk) and Merito theme. No OpenText code was copied.

## Develop

```sh
pnpm --dir extensions/sidebar/events-reference test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/events-reference bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=events-reference-readme).
