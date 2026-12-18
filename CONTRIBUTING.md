# Contributing

Work in this repository is planned in OpenText Core Software Delivery Platform (SDP). Every change
traces back to an SDP work item, and the conventions below let SDP link branches, commits and pull
requests to those items automatically.

## Development setup

You need **Node 26** (the version is in `.nvmrc`), **pnpm**, which installs the version pinned in
`package.json`, and **[gitleaks](https://github.com/gitleaks/gitleaks#installing)** (`brew install gitleaks`
on macOS). `pnpm install` adds a pre-commit hook that runs gitleaks on your staged changes and blocks any
commit containing a secret or an SDP tenant value. CI scans the full history again on every pull request.

```sh
pnpm install      # install dependencies
pnpm verify       # lint, type-check, build and test: the same checks CI runs
```

Other scripts: `pnpm format` (fix formatting with Biome), `pnpm typecheck`, `pnpm build`, `pnpm test` and
`pnpm test:watch`. CI runs the same checks on every pull request.

To start a new Amplifier, generate it from a template. It builds, tests and bundles as generated:

```sh
pnpm create-plugin story-readiness --work-item us#123   # creates extensions/sidebar/story-readiness
pnpm create-plugin bulk-close --kind toolbar-button --work-item us#124   # extensions/toolbar-button/bulk-close
pnpm create-plugin open-defects --kind scripted-widget --work-item us#125   # extensions/scripted-widget/open-defects
pnpm create-plugin feature-risks --kind grid-tab --work-item us#126   # extensions/grid-tab/feature-risks
pnpm create-plugin story-review --kind aviator-chip --work-item us#127   # extensions/aviator-chip/story-review
```

## Plugin metadata

Each plugin's `package.json` describes it: the standard `version`, `author`, `license` and
`repository.directory` fields, plus a `merito` block:

| Field | Meaning |
| --- | --- |
| `pluginType` | The plugin's kind, matching its `extensions/<kind>/` folder |
| `status` | `active`, `example`, `experimental` or `parked`. Parked plugins aren't bundled |
| `feature`, `workItems` | The SDP feature and work items behind the plugin |
| `testing.level` | `automated` (tests against the mocked SDP) or `tenant-verified`, with `testing.lastVerified` giving the date and SDP version of the last check in a real tenant |

Raise `version` when a plugin's behavior changes. The bundle step writes `merito-plugin.json` into each
zip with the version, commit and build date, so a deployed plugin can be traced back to its source. A
test checks every plugin's metadata.

## Plugin configuration checks

Every plugin's `action-configuration.json` is checked against the rules for its type before anything is
built: `pnpm check:plugins` (part of `pnpm verify` and CI). The bundle step runs it first, then checks each
plugin's built configuration again after workspace scoping, and refuses to zip one that fails. A plugin
that SDP accepts can still break SDP screens, so passing an upload isn't enough.

The rules live in the SDK (`validatePlugin` in `packages/sdk/src/action-config.ts`), from OpenText's
help and from what SDP's External action editor enforced in our tenant:

- `entity_type` is an array of at least one entity type, and `views` is an array. The editor validates
  its whole list of plugins on every save, so one plugin without them blocks uploads for everyone.
- Sidebars, toolbar buttons and scripted widgets have an `icon` from SDP's icon set.
- The name is `merito-<type>-<folder>`, unique across the shared space.
- Only keys SDP keeps for that type: it silently drops any other key on save.
- Each type's own settings, such as `mode.name`, a page `url` in the bundle, and toolbar `dialog` sizes.

Parked plugins aren't bundled. Their problems are listed but don't fail the check, and must be fixed
before the plugin is un-parked.

## Limiting plugins to workspaces

SDP can limit a plugin to chosen workspaces with the `workspaces` key. Never commit workspace IDs.
Set `MERITO_PLUGIN_WORKSPACES` (comma-separated IDs) in your environment or untracked `.env`, and
`.github/scripts/bundle-extensions.sh` adds the allow-list to each bundle it builds. Without it,
bundles work in every workspace. Tests fail if a committed configuration carries workspace IDs.

## Branches

- One branch per feature: `feat#<featureId>/<short-kebab-name>`, e.g. `feat#19002/infrastructure-config-github`.
- Small standalone changes: `us#<id>/<name>`, `qs#<id>/<name>` or `defect#<id>/<name>`.
- Quote branch names in the shell, because `#` starts a comment: `git switch -c "feat#19002/my-change"`.

## Commits

Start every commit message with the work item it delivers:

- `us#<id>: <summary>` for a user story
- `qs#<id>: <summary>` for a test-only or documentation-only change
- `defect#<id>: <summary>` for a fix

## Pull requests

- Open pull requests against `main` from a branch in this repository. Pull requests from forks are not
  accepted and their workflows are skipped.
- Start the title with the branch's work item, e.g. `feat#19002: Infrastructure config: GitHub <-> SDP integration`.
- In the body, give a detailed summary and a **Work items** list of every `us#`, `qs#` and `defect#` delivered.
- Defect patterns do not apply to pull requests, so a defect fix's PR title must also carry a `feat#` or `us#`.
- CI must pass. Pull requests are reviewed and merged by a maintainer using **Rebase and merge** (the only
  merge method enabled). Rebasing re-dates each commit at merge time, so the SDP integration sends every
  commit to SDP; merge commits and squash merges are off (see docs/issue-reports/IR-03).

## Dependency updates

Dependabot opens pull requests for dependency updates. They are linked to the standing SDP quality
story `qs#19010`, so their commits and titles start with `qs#19010:`. Use the same prefix for any manual
dependency-only update.

## License

The kit is licensed under the [Apache License, Version 2.0](LICENSE). By contributing, you agree your
contribution is licensed under the same terms (section 5 of the License). Keep [NOTICE](NOTICE) up to date:
add an attribution there when you port or include third-party work.

## Never commit

Tenant URLs, shared space or workspace IDs, user names, emails or credentials. Keep local notes in
`.local/` and environment values in `.env`; both are gitignored.
