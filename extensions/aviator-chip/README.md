# Aviator Chips

Ready-made prompt chips for OpenText™ Software Delivery Aviator.

**Where it appears:** The Aviator panel in SDP, as one-click prompts tailored to the current context.

## Amplifiers

- **[Review Acceptance Criteria](review-acceptance-criteria)**: a chip on story details that asks Aviator to review the story's
  acceptance criteria. It's the generated starting point.

## Adding an Amplifier

Each Amplifier is a workspace package in its own folder, `extensions/aviator-chip/<name>/`, built on the
[Amplifier SDK](../../packages/sdk). Generate one with
`pnpm create-plugin <name> --kind aviator-chip --work-item us#<id>`. Name its test classes `aviator-chip.<name>.<layer>`, as described in the
[testing conventions](../../docs/conventions/testing.md).
