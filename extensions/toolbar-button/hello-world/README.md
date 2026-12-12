# Hello World

A toolbar button for OpenText Core Software Delivery Platform (SDP), built with the
[Amplifier SDK](../../../packages/sdk). It appears on the toolbar of story lists and details, opens in a
dialog, shows what it received from SDP and refreshes SDP when you select **Done**.

## Develop

```sh
pnpm --dir extensions/toolbar-button/hello-world test     # or pnpm test from the repo root
pnpm --dir extensions/toolbar-button/hello-world bundle   # builds dist/ for upload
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

1. Run `.github/scripts/bundle-extensions.sh` from the repo root. It writes
   `bundles/toolbar-button-hello-world.zip`, which holds `action-configuration.json` and the `hello-world/` page.
   CI also publishes it as the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**.

External actions are a technical preview in SDP. For help with your own implementation, contact
[Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
