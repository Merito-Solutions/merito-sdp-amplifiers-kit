# Hello World

A sidebar plugin for OpenText Core Software Delivery Platform (SDP), built with the
[Amplifier SDK](../../../packages/sdk). It shows the context SDP passes in and follows selection
changes.

## Develop

```sh
pnpm --dir extensions/sidebar/hello-world test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/hello-world bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

## Deploy to SDP

1. Run `.github/scripts/bundle-extensions.sh` from the repo root. It writes
   `bundles/sidebar-hello-world.zip`, which holds `action-configuration.json` and the `hello-world/` page.
   CI also publishes it as the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**.
3. Adjust `entity_type`, `views` and `mode.modules` in `action-configuration.json` to choose where the
   sidebar appears.

External actions are a technical preview in SDP. For help with your own implementation, contact
[Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
