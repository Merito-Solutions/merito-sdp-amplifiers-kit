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
- **Playwright:** browser tests live in `tests/browser/<kind>/<name>.browser.ts`, and our JUnit reporter
  (`tests/browser/support/junit-reporter.ts`) names them `<kind>.<name>.ui`; the harness's own tests are
  `platform.browser-harness.ui`. The test name is the `describe` title and the `test` title, joined with
  `›`. Link a test to its work item with `covers('us#123')` as the test's details.

  API tests (`*.api.test.ts`) call a real SDP workspace with the repository's secrets, which CI passes in
  as `SDP_*` environment variables. Wrap them in `describe.skipIf(...)`, so they skip where the secrets
  aren't set, and never print tenant values.

Results go to `test-results/` and CI uploads them as `junit-*` artifacts for SDP.

## Browser tests

Browser tests run each plugin's built page in a real browser, inside a simulated SDP host
(`tests/browser/harness/host.html`) that plays SDP's part: it fills the plugin's URL tokens from its
`action-configuration.json`, answers REST calls with canned data, and records the events the plugin sends.
They need no tenant, and every value in them is a placeholder.

```sh
pnpm build          # the tests use the built plugins
pnpm test:browser   # runs them in Chromium
pnpm test:demo      # slower, one at a time, for demo videos
```

Every passing plugin test leaves a video in `demo-videos/`, named after its class and test.

## How SDP organizes and classifies our tests

Names are only half the story. In SDP, every test lands in the right place without anyone sorting it by
hand:

- **Application modules** mirror the kit: Platform (CI/CD, repository safety, SDK), then one module per
  plugin type and per plugin. Features carry the module they build, so quality can be read by area.
- **Classification is automatic.** Because the class name carries the type, plugin and layer, SDP can file
  each test under its module and give it a test type (sanity, regression, API or UI) as results arrive.
- **Coverage follows the work.** Each test declares the work item it covers, next to the test code. After
  CI reports results, the test shows on its story's Tests tab and its runs count toward that story's
  coverage. In Vitest the tag is one line in the test:

  ```ts
  beforeEach(async ({ annotate }) => {
    await annotate('us#21009', 'work_item');
  });
  ```

The result is traceability from story to test to run, kept up to date by the pipeline rather than by
people.

> [!TIP]
> Getting SDP to classify and link tests reliably takes some care: workspace configuration, naming
> discipline and the right integration for your CI/CD platform. If you'd like the same for your own teams,
> [talk to Merito](https://www.merito.com/book-consultation?interest=opentext&utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=testing-conventions).
