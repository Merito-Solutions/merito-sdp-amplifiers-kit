# Toolbar Buttons

One-click actions on the entities selected in a list or open in details.

**Where it appears:** The toolbar of an entity list or an entity's details. The button acts on the current selection.

## Amplifiers

- **[Selection Inspector](selection-inspector)**: shows the selection and tokens SDP passes to a toolbar button, then
  refreshes SDP and closes. It's the generated starting point.

## Adding an Amplifier

Each Amplifier is a workspace package in its own folder, `extensions/toolbar-button/<name>/`, built on the
[Amplifier SDK](../../packages/sdk). Generate one with
`pnpm create-plugin <name> --kind toolbar-button --work-item us#<id>`. Name its test classes `toolbar-button.<name>.<layer>`, as described in the
[testing conventions](../../docs/conventions/testing.md).
