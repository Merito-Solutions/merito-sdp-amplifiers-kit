# Sidebar Plugins

Context-aware side panels that open next to a module or an entity's details.

**Where it appears:** The SDP sidebar, in a module's list view or in an entity's details. The plugin receives the current context (for example, the selected entity) through URL tokens.

## Amplifiers

- **[Context Inspector](context-inspector)**: shows the context SDP passes to a sidebar and follows selection
  changes. It's the generated starting point.
- **[Setup Check](setup-check)**: checks that a tenant is ready for Amplifiers: URL tokens, REST reads
  and writes with SDP's XSRF header, and SDP events.
- **[Story Readiness](story-readiness)**: checks a story's readiness (description, acceptance criteria,
  estimate and test coverage), suggests fixes and applies the simple ones in one click.

- **[Traceability](traceability)**: shows a story's chain from tests to runs to
  defects, with coverage gaps flagged.
- **[Feature Work Items](feature-work-items)**: lists the stories, defects and quality stories under the
  selected features, and opens them in one click.
- **[WSJF](wsjf)**: shows a feature's WSJF score and cost of delay, and updates its job size.
- **[Events Reference](events-reference)**: shows every URL token SDP passes to a sidebar and sends each
  sidebar event, for plugin developers.

Feature Work Items, WSJF and Events Reference are inspired by OpenText's own examples and credit them.

Planned:

- **Bulk Triage**: applies triage actions to many selected items at once from the list view

## Adding an Amplifier

Each Amplifier is a workspace package in its own folder, `extensions/sidebar/<name>/`, built on the
[Amplifier SDK](../../packages/sdk). Generate one with
`pnpm create-plugin <name> --work-item us#<id>`. Name its test classes `sidebar.<name>.<layer>`, as described in the
[testing conventions](../../docs/conventions/testing.md).
