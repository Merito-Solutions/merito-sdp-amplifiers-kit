# Selection Inspector

A toolbar button for OpenText Core Software Delivery Platform (SDP), built with the
[Amplifier SDK](../../../packages/sdk). It appears on the toolbar of story lists and details, opens in a
dialog, shows what it received from SDP and refreshes SDP when you select **Done**.

## Develop

```sh
pnpm --dir extensions/toolbar-button/selection-inspector test     # or pnpm test from the repo root
pnpm --dir extensions/toolbar-button/selection-inspector bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

## Configure

`action-configuration.json` uses the keys OpenText documents for custom toolbar buttons:

- `entity_type` and `views` (`list`, `details`) choose where the button appears.
- `single_entity`: `true` for exactly one entity, `false` for one or more, `null` to allow no selection.
- `dialog` (`small`, `medium` or `large`) opens the page in a dialog. Remove it to open the page in a new
  tab; the SDK then posts events to `window.opener`, and **Done** closes the tab.
- `events: true` lets the page post events back to SDP.

## Deploy to SDP

`.github/scripts/bundle-extensions.sh` packages this plugin as `bundles/toolbar-button-selection-inspector.zip`, and CI publishes
it in the `extension-bundles` artifact. A shared space admin deploys it as an SDP external action, which is
a technical preview. OpenText's [external actions documentation](https://admhelp.microfocus.com/valueedge/en/latest/Online/Content/AdminGuide/external-actions-overview.htm) has the current steps.

Want help deploying or tailoring this plugin? [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
