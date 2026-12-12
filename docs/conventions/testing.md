# Testing conventions

How tests in the Merito SDP Amplifiers Kit are named, how they are organized in OpenText Core Software
Delivery Platform (SDP), and how SDP classifies them automatically.

## How SDP identifies a test

CI writes JUnit XML, and the SDP GitHub Actions integration sends it to SDP. For JUnit results SDP
receives only two parts of each test's identity:

| JUnit attribute | SDP field |
| --- | --- |
| `testcase@classname` | Class name |
| `testcase@name` | Test name |

The **package** field is always empty for JUnit results, and renaming a class or test creates a new
test in SDP. That is why the class name carries the classification and why names should stay stable.

## Naming a test

### Class name: `<type>.<extension>.<layer>`

Lower-case segments, words joined with hyphens.

| Segment | Values |
| --- | --- |
| `type` | `platform`, `sidebar`, `toolbar-button`, `grid-tab`, `aviator-chip`, `scripted-widget` (matches the `extensions/<kind>/` folders; `platform` is the kit itself) |
| `extension` | The extension's folder name, e.g. `story-readiness`. For `platform`: `ci-cd`, `repo-safety` or `sdk` |
| `layer` | `smoke`, `component`, `api` or `ui` |

Examples:

- `platform.repo-safety.smoke`
- `sidebar.story-readiness.component`
- `toolbar-button.bulk-close.api`
- `sidebar.traceability.ui`

### Test name: plain-English behavior

Describe what the extension does, not how the test works. Start with a verb, use sentence case, no
trailing period:

- `shows a warning when acceptance criteria are missing`
- `refreshes the list after closing the selected defects`

Keep names unique within a class and stable over time.
With `it.each`, put only strings in the title placeholders (`%s`). Formatting a function or object
prints its source into the name, which makes the name unreadable in SDP.

### Setting the names in each framework

- **Vitest:** the root `vitest.config.ts` sets the class from the test file's path with
  `tests/support/junit-classname.ts`:
  - `packages/sdk/**` becomes `platform.sdk.<layer>`
  - `tests/platform/**` becomes `platform.repo-safety.<layer>`
  - `extensions/<kind>/<name>/**` becomes `<kind>.<name>.<layer>`

  The layer comes from the file name: `*.api.test.ts` is `api`, `*.ui.test.ts` is `ui`, and anything else
  is `component`. The test name is the `describe` title and the `it` title, joined with `>`, such as
  `extension kinds > covers all five SDP external action types`.
- **Playwright:** put the behavior in the `test` title. The JUnit reporter derives the class itself, so a
  small post-processing step or custom reporter will apply the convention when the first UI tests land.

  API tests (`*.api.test.ts`) call a real SDP workspace with the repository's secrets, which CI passes in
  as `SDP_*` environment variables. Wrap them in `describe.skipIf(...)`, so they skip where the secrets
  aren't set, and never print tenant values.

Results go to `test-results/` and CI uploads them as `junit-*` artifacts for SDP.

## Application modules

Application modules organize our tests and features in SDP. Features are assigned the module they build;
tests are assigned by the rules below.

```text
Application Modules
└─ Merito SDP Amplifiers Kit
   ├─ Platform
   │  ├─ CI/CD & SDP Integration
   │  ├─ Repository Safety
   │  └─ SDK
   ├─ Sidebar Plugins
   │  ├─ Story Readiness
   │  ├─ Traceability
   │  └─ Bulk Triage
   ├─ Toolbar Buttons
   ├─ Grid Tabs
   ├─ Aviator Chips
   └─ Scripted Widgets
```

When a new extension starts, add a module for it under its type, assign it to the extension's feature,
and add an assignment rule for it. Extensions ported from OpenText examples sit under their type like any
other extension; their attribution lives in the extension's README and in `NOTICE`.

## Assignment rules

SDP assignment rules set field values on automated tests whose details match a condition. They are
configured by a workspace admin in the SDP workspace settings; they cannot be set through the API we use.
Each rule filters on **Class name**. The filter is plain text with `*` as a wildcard, not a regular
expression: `platform.repo-safety.*` works, `^platform\.repo-safety\.` matches nothing. The rule editor
shows "Currently affected tests" as you type, and saving a rule applies it to existing tests straight away.

When creating a rule:

- Assign only the most specific module (e.g. Repository Safety, not Platform as well). Filtering by a
  parent module already includes its children.
- Check "Assign … even if the field has a value" so rules also correct tests assigned earlier.

### Application module rules

| Rule | Class name matches | Application module |
| --- | --- | --- |
| Platform: CI/CD | `platform.ci-cd.*` | Platform / CI/CD & SDP Integration |
| Platform: Repository Safety | `platform.repo-safety.*` | Platform / Repository Safety |
| Platform: SDK | `platform.sdk.*` | Platform / SDK |
| Sidebar: Story Readiness | `sidebar.story-readiness.*` | Sidebar Plugins / Story Readiness |
| Sidebar: Traceability | `sidebar.traceability.*` | Sidebar Plugins / Traceability |
| Sidebar: Bulk Triage | `sidebar.bulk-triage.*` | Sidebar Plugins / Bulk Triage |
| Toolbar Buttons | `toolbar-button.*` | Toolbar Buttons |
| Grid Tabs | `grid-tab.*` | Grid Tabs |
| Aviator Chips | `aviator-chip.*` | Aviator Chips |
| Scripted Widgets | `scripted-widget.*` | Scripted Widgets |

The type-level rules (Toolbar Buttons and below) catch new extensions until their own module and rule
are added. When an extension gets its own rule, check which module wins on a test that matches both,
and update this section with the result.

### Test type rules

These use the workspace's existing Test Type values.

| Rule | Class name matches | Test type |
| --- | --- | --- |
| Layer: smoke | `*.smoke` | Sanity |
| Layer: component | `*.component` | Regression |
| Layer: API | `*.api` | API |
| Layer: UI | `*.ui` | UI, End to End |

Framework (JUnit) is set by the integration. The workspace's Testing Tool list has no Vitest or
Playwright values, so testing tool is not assigned. Add those values to the list if we want it.

## Linking tests to stories

Each test declares the SDP work item it covers as a JUnit property:

```xml
<testcase classname="platform.repo-safety.smoke" name="LICENSE is Apache-2.0">
  <properties><property name="work_item" value="us#21009"/></properties>
</testcase>
```

- Values are work item prefixes from our conventions: `us#<id>`, `qs#<id>`, `defect#<id>` or `feat#<id>`.
  Repeat the property to link one test to several work items.
- The tag lives next to the test code, and the test name stays clean. Changing a tag never creates a new
  test in SDP.

In Vitest, add the tag with the test context's `annotate`. A `beforeEach` tags every test in a `describe`
block:

```ts
describe('extension kinds', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21009', 'work_item');
  });
  // ...
});
```

Vitest's JUnit reporter writes each annotation as a property named after its type.

**How the link is made:** the SDP GitHub Actions integration doesn't link tests to stories, so the
`SDP Integration` workflow runs `.github/scripts/link-tests-to-stories.py` after it sends the results,
on CI `completed` events. The script reads the JUnit artifact, finds each tagged test in SDP by class and
name, and adds the work item to the test's **covered content**. The test then shows on the story's Tests
tab, and its runs count toward the story's coverage.

- **Add-only:** links are never removed, so links made by hand in SDP are kept. To remove a link,
  remove the tag and unlink the test in SDP.
- The script runs from the workflow on `main`, so tags start linking once the change is merged. After that,
  pull request runs link too.
- It needs the CI API key to be allowed to edit tests in the workspace.

**Setting the property in each framework:** the smoke script writes it directly. Playwright can write test
annotations as JUnit properties, and Vitest will do the same through the toolchain in us#22004.
