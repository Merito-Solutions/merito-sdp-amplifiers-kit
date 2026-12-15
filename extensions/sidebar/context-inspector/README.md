# Context Inspector

A sidebar plugin for OpenText Core Software Delivery Platform (SDP), built with the
[Amplifier SDK](../../../packages/sdk). It shows the context SDP passes in and follows selection
changes.

## Develop

```sh
pnpm --dir extensions/sidebar/context-inspector test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/context-inspector bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

## Deploy to SDP

`.github/scripts/bundle-extensions.sh` packages this plugin as `bundles/sidebar-context-inspector.zip`, and CI publishes
it in the `extension-bundles` artifact. A shared space admin deploys it as an SDP external action, which is
a technical preview. OpenText's [external actions documentation](https://admhelp.microfocus.com/valueedge/en/latest/Online/Content/AdminGuide/external-actions-overview.htm) has the current steps.

Want help deploying or tailoring this plugin? [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
