# Scripted Widgets

Dashboard widgets that combine SDP data with data from other tools.

**Where it appears:** SDP dashboards, next to the built-in widgets.

> **Parked:** scripted widgets aren't bundled and must not be uploaded while we work out a safe build and
> validation approach. In testing, a widget stopped SDP dashboards from loading.

## Amplifiers

- **[Filtered List](filtered-list)**: shows stories, defects or features that match a filter chosen on its
  configuration page, and opens them as a list. It's the generated starting point.

## Adding an Amplifier

Each Amplifier is a workspace package in its own folder, `extensions/scripted-widget/<name>/`, built on the
[Amplifier SDK](../../packages/sdk). Generate one with
`pnpm create-plugin <name> --kind scripted-widget --work-item us#<id>`. Name its test classes `scripted-widget.<name>.<layer>`, as described in the
[testing conventions](../../docs/conventions/testing.md).
