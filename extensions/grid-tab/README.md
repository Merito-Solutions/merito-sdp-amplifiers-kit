# Grid Tabs

Extra tabs with a grid of related entities, filtered by the current context.

**Where it appears:** A tab in an entity's details, showing a grid of entities related to it.

## Amplifiers

- **[Feature Defects](feature-defects)**: adds a tab to each feature's details with a grid of the feature's
  defects. It's the generated starting point.

## Adding an Amplifier

Each Amplifier is a workspace package in its own folder, `extensions/grid-tab/<name>/`, built on the
[Amplifier SDK](../../packages/sdk). Generate one with
`pnpm create-plugin <name> --kind grid-tab --work-item us#<id>`. Name its test classes `grid-tab.<name>.<layer>`, as described in the
[testing conventions](../../docs/conventions/testing.md).
