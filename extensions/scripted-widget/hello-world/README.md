# Hello World

A scripted widget for OpenText Core Software Delivery Platform (SDP) dashboards, built with the
[Amplifier SDK](../../../packages/sdk). Its configuration page lets you choose stories, defects or features
and a filter from SDP's filter dialog. The widget shows what it is set to and opens the matching items as a
list.

## Develop

```sh
pnpm --dir extensions/scripted-widget/hello-world test     # or pnpm test from the repo root
pnpm --dir extensions/scripted-widget/hello-world bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

## How it works

- `index.html` is the widget and `configure.html` its configuration page, listed in
  `mode.configuration_pages`. SDP passes each page a `panel_id`, and the SDK's `createWidgetBridge` adds it
  to every message.
- The configuration is saved per user and per widget, shaped like the example in OpenText's help:
  `{ data: { entity_type, subtypes, filter } }`.
- The widget makes no REST calls: SDP converts the filter to a query and opens the list.

## Deploy to SDP

1. Run `.github/scripts/bundle-extensions.sh` from the repo root. It writes
   `bundles/scripted-widget-hello-world.zip`, which holds `action-configuration.json` and the `hello-world/` pages.
   CI also publishes it as the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**.
3. Add the widget to a dashboard and open its configuration.

External actions are a technical preview in SDP. For help with your own implementation, contact
[Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
