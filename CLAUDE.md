# CLAUDE.md

Standing instructions for Claude Code in this repository.

## Project purpose

**Merito SDP Amplifiers Kit** (`merito-sdp-amplifiers-kit`) is a **public, customer-facing** Merito
repository of extensions ("Amplifiers") for OpenText Core Software Delivery Platform (SDP), covering every
SDP external action type: sidebar plugins, toolbar buttons, grid tabs, Aviator chips and scripted widgets.
It is both a showcase and a delivery kit. It exists to:

1. Show Merito's excellence at extending the SDP platform.
2. Advertise Merito's Amplifiers and SDP extension capabilities.
3. Showcase an agentic SDLC: work is planned in SDP, built by Claude Code, and traced back to SDP.
4. Showcase Playwright test automation integrated with SDP.

Development is **spec-driven**: every change starts from an SDP work item and its acceptance criteria.

Branding: "Merito SDP Amplifiers Kit" is the umbrella name. Keep OpenText's type names (Sidebar Plugins,
Toolbar Buttons, Grid Tabs, Aviator Chips, Scripted Widgets) so customers can match OpenText docs and SDP settings.

## Non-negotiable rules

- **Never commit, print or echo** tenant URLs, shared space or workspace IDs, user names, emails or
  credentials. This includes code, docs, commit messages, PR text, logs and screenshots.
- All SDP values in CI come from GitHub repository **secrets**: `SDP_URL`, `SDP_SHARED_SPACE`,
  `SDP_WORKSPACE`, `SDP_CLIENT_ID`, `SDP_CLIENT_SECRET`. Check them with `gh secret list` (names only).
  Never move them to repository variables: variable values appear unmasked in public Actions logs.
- Local-only material (specs, decisions, notes) lives in `.local/` and is never committed.
- Tenant-specific values Claude Code needs for the SDP (Octane) MCP live in `CLAUDE.local.md`, which is
  gitignored. Never copy them into a committed file.
- **Do not merge pull requests. Do not push to `main`.**
- Do not add AI co-author trailers to commits.
- Use American English in all code, docs and comments.

## Working from SDP

- Before starting a story, read it through the Octane MCP (`mcp__octane__*`, IDs in `CLAUDE.local.md`):
  description, acceptance criteria and comments. **Work from the story's acceptance criteria.** If the
  story and a spec disagree, raise it; the story wins once agreed.
- Claude Code may update SDP work items itself: move phases (In Progress when work starts), comment on
  progress, and record joint decisions in plain English as comments or description updates.
- Specs are named `MSK-SPEC-###`; individual items inside a spec are `SPEC-##`. SDP features list the
  `SPEC-##` items they deliver.

## Traceability conventions

These match the SCM patterns configured in the SDP workspace, so commits, branches and pull requests
link to work items automatically.

### Branches

One branch per feature: `feat#<featureId>/<short-kebab-name>`. Small standalone changes may use
`us#<id>/<name>`, `qs#<id>/<name>` or `defect#<id>/<name>`. **Always quote branch names in the shell**
because `#` starts a comment.

```sh
git switch -c "feat#19002/infrastructure-config-github"
git switch -c "defect#12345/fix-token-parsing"
```

### Commits

Every commit starts with the work item it delivers:

| Prefix | Use for | Example |
| --- | --- | --- |
| `us#<id>:` | User story | `us#21006: Add CLAUDE.md with project conventions` |
| `qs#<id>:` | Test-only or docs-only change | `qs#30001: Add API tests for the REST client` |
| `defect#<id>:` | Fix | `defect#12345: Handle missing XSRF cookie` |

### Pull requests

- Title starts with the branch's work item: `feat#19002: Infrastructure config: GitHub <-> SDP integration`.
- Body: a detailed summary, then a **Work items** list of every `us#`, `qs#` and `defect#` delivered.
- Defect patterns do not apply to pull requests, so a defect PR title must also carry a `feat#` or `us#`,
  e.g. `us#21001: Fix token parsing (defect#12345)`.

## Repository layout

A pnpm workspace (Node 26, TypeScript 7, Vite, Vitest, Biome). `pnpm verify` runs lint, plugin
configuration checks, type-check, build and test, as CI does.

```text
packages/sdk/                  Shared TypeScript SDK: URL context, postMessage bridge, widget bridge, REST client, action config checks; ./testing has a mocked SDP
templates/<kind>/              Templates for pnpm create-plugin (scripts/create-plugin.mjs); one per extension kind
extensions/<kind>/<name>/      One workspace package per SDP extension; each kind folder has a README
  kinds: sidebar, toolbar-button, grid-tab, aviator-chip, scripted-widget
tests/                         Repository-level tests (workspace layout); later cross-extension and Playwright UI tests
docs/                          Public documentation (no tenant-specific values)
docs/conventions/              Testing and other conventions
docs/integration/              GitHub to SDP setup guide and workflow templates
docs/issue-reports/            IR-##-<name>.md reports of vendor or platform issues
.github/workflows/             CI, SDP integration, E2E dispatch and (later) Deploy
.local/                        Local-only specs, decisions, notes (gitignored)
```

## CI/CD

- `CI` runs on pull requests to `main` (opened, updated, reopened) and on every push or merge to `main`.
- `Deploy` (later) runs on `main` only, after CI passes.
- `SDP Integration` reports CI (and later Deploy) runs, test results and pull requests to SDP. Its
  `workflow_run` trigger only fires once the workflow file is on `main`.
- Fork pull requests are skipped by design; they never receive secrets.
- `E2E dispatch` (us#20026) runs after CI passes for a push to `main`: it starts Merito's private real-tenant
  end-to-end tests with this commit's SHA and CI run id, using a GitHub App token limited to Actions: write.
  It sends nothing about the tenant, and skips with a notice until its three `E2E_DISPATCH_*` secrets exist.
- Every workflow here, and every template in `docs/integration/templates/`, runs on GitHub-hosted runners
  (`ubuntu-latest` and similar). Never use `self-hosted` or a Merito runner label: public-repo code must never
  reach Merito's self-hosted runners. `tests/platform/hosted-runners.test.ts` enforces it (us#19029).
- Pin third-party actions to a full commit SHA with the version in a comment. Dependabot proposes updates;
  its commits and PR titles are prefixed with the standing dependency-update story `qs#19010`.
- Every workflow declares least-privilege `permissions:`.
- Secret scanning (us#19005): gitleaks with our SDP rules in `.gitleaks.toml` runs as a pre-commit hook and
  as the `Secret scan` CI job over the full history; GitHub secret scanning and push protection are on. Never
  bypass the hook. If it flags something, remove the value; don't allowlist it unless it is a documented
  placeholder.
- Plugin configuration checks (us#23004): `pnpm check:plugins` runs the SDK's `validatePlugin` on every
  plugin and template, in CI and `pnpm verify`; the bundle step re-checks each built configuration and
  refuses to zip one that fails. When tenant testing teaches a new editor rule, add it to the SDK
  validators with the defect number, not as a one-off test.
- Biome lints and formats code and JSON only. It is configured not to touch Markdown or YAML, so docs and
  workflows keep their hand-written formatting.
- Pull requests are merged with **Rebase and merge** only (merge commits and squash are disabled), because
  the SDP integration picks commits by date and would miss older ones (defect#20007, IR-03). Keep each
  commit meaningful and correctly prefixed: every commit lands on `main` as-is.
- `docs/integration/templates/` holds copyable versions of our workflows for the public setup guide
  (`docs/integration/github-sdp-setup.md`). When a workflow, pinned action or the linking script changes,
  update the template in the same pull request. Dependabot does not scan the templates; smoke tests fail
  if the linking script or the SDP integration pin drift.
- Each kind's starter example (`sidebar/context-inspector`, `toolbar-button/selection-inspector`, `grid-tab/feature-defects`, `aviator-chip/review-acceptance-criteria`, `scripted-widget/filtered-list`) is exactly what `pnpm create-plugin <name> --kind <kind>` generates
  (with `--work-item us#21011` for sidebar, `us#19012` for toolbar-button, `us#20010` for scripted-widget, `us#19013` for grid-tab, `us#20011` for aviator-chip); a test enforces it. After changing
  `templates/<kind>/`, delete and regenerate it.

## Testing approach

1. Vitest component tests with a mocked SDP parent window, plus API tests. These come first.
2. Playwright UI tests against SDP later.

All test runners write JUnit XML to `test-results/` so CI can send results to SDP. `pnpm test:coverage`
also writes V8 coverage; CI publishes the line coverage as a README badge.

Name tests and keep application modules and assignment rules in step with
[docs/conventions/testing.md](docs/conventions/testing.md): test class `<type>.<extension>.<layer>`, test name in
plain-English behavior. When a new extension starts, create its application module in SDP (Octane MCP),
assign it to the feature, and add its assignment rule to the doc for a workspace admin to apply.
Tag every test with the work item it covers (`<property name="work_item" value="us#<id>"/>`; in Vitest,
`annotate('us#<id>', 'work_item')`); the SDP Integration workflow links it to that story (see "Linking tests to stories" in the conventions doc).

## Issue reports

When we find a potential issue in an OpenText product or another vendor tool:

1. Log a defect in SDP (under the feature where it was found) and put the workaround on a `defect#` branch.
2. Write `docs/issue-reports/IR-##-<short-kebab-name>.md` from `TEMPLATE.md` and add it to the index in
   `docs/issue-reports/README.md`. Keep its status and dated notes current.
3. Be factual and constructive: behavior, root cause, workaround. No blame.
4. Issues are resolved with the vendor through a **private channel only**. Never open public issues on vendor
   repositories, and never put support case numbers or support communication in the repo. Case numbers
   go on the SDP defect only.

## Attribution

- The kit is licensed under Apache-2.0 (`LICENSE`); `NOTICE` carries the Merito attribution
  (Merito Solutions, Inc., https://www.merito.com) and must list every third-party attribution.
- Extensions derived from OpenText examples credit OpenText in their README and in `NOTICE`.
- Extensions created by Merito credit Merito.
- Names: use the legal name "Merito Solutions, Inc." only in copyright lines (`NOTICE`, README license);
  everywhere else use the brand "Merito" (DBA), linking to https://www.merito.com.
