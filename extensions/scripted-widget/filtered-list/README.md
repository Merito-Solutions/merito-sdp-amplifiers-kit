# Filtered List

> **Parked:** don't upload this widget to SDP. See [Parked: do not upload](#parked-do-not-upload).

A scripted widget for OpenText Core Software Delivery Platform (SDP) dashboards, built with the
[Amplifier SDK](../../../packages/sdk). Its configuration page lets you choose stories, defects or features
and a filter from SDP's filter dialog. The widget shows what it is set to and opens the matching items as a
list.

## Develop

```sh
pnpm --dir extensions/scripted-widget/filtered-list test     # or pnpm test from the repo root
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

## How it works

- `index.html` is the widget and `configure.html` its configuration page, listed in
  `mode.configuration_pages`. SDP passes each page a `panel_id`, and the SDK's `createWidgetBridge` adds it
  to every message.
- The configuration is saved per user and per widget, shaped like the example in OpenText's help:
  `{ data: { entity_type, subtypes, filter } }`.
- The widget makes no REST calls: SDP converts the filter to a query and opens the list.

## Parked: do not upload

Scripted widgets are parked while we work out a safe build and validation approach. In testing, this widget
stopped SDP dashboards from loading, so it isn't bundled and must not be uploaded to a tenant. The code
stays here for reference.

Interested in custom SDP dashboard widgets? [Talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=plugin-readme).
