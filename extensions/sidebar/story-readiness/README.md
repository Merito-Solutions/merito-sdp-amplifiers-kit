# Story Readiness

A sidebar plugin for OpenText Core Software Delivery Platform (SDP) that checks whether a story is ready
to plan: it has a description, acceptance criteria, an estimate and at least one covering test. Open it
next to a story's details in the Backlog module.

## The panel

The panel shows **Ready** or **Not ready**, how many rules passed, and a checklist with each rule's
status (**Pass** or **Fail**), what it found and, for a failed rule, a suggested fix. Selecting another
story re-checks it without reloading the panel. **Refresh** reloads the story after you edit it.

## One-click fixes

Two failed rules can be fixed from the panel. Nothing is saved until you click.

| Rule | Fix | What it saves |
|---|---|---|
| **Acceptance criteria** | **Add acceptance criteria** | Appends an "Acceptance criteria" heading and one empty list item to the description, keeping the existing text. The rule keeps failing until you write the criterion in SDP. |
| **Estimate** | Enter points, then **Save estimate** | Sets story points to a whole number from 1 to 999 |

After a save, the panel asks SDP to refresh the story (`octane_refresh_entity`) and re-checks it. If the
save fails, the panel shows why and the story is unchanged. The description and test coverage rules
have no automatic fix; their suggestions say what to do.

## Readiness rules

A story is **Ready** only when every rule passes. Each failed rule comes with a suggested fix.

| Rule | Passes when |
|---|---|
| **Description** | The description has at least 20 words outside the acceptance criteria |
| **Acceptance criteria** | The description has an "Acceptance criteria" heading followed by at least one non-empty list item, or at least one Given/When/Then scenario |
| **Estimate** | Story points are set and greater than zero |
| **Test coverage** | At least one test covers the story |

SDP has no acceptance criteria field, so the rules read the description. The heading can be any element
(a paragraph, bold text or a heading), in any case, with or without a colon. The rules are in
[`src/rules.ts`](src/rules.ts).

## What it reads and writes

When you select one story, the panel makes two REST reads with your SDP session. It writes only when
you click a fix: `PUT stories/<id>` with SDP's `XSRF-HEADER`.

| Request | Why |
|---|---|
| `GET stories/<id>?fields=id,name,description,story_points,phase` | The text and estimate the checks look at |
| `GET tests?query="covered_content EQ {id EQ <id>}"&limit=1` | The number of tests that cover the story, from `total_count` |

Selecting another story re-checks without reloading the panel. If a read fails, the panel shows SDP's
HTTP status and error code.

SDP may also list the panel on other work items in the Backlog module, such as defects and quality
stories, even though the plugin is set to stories only. There the story read answers HTTP 404, so the panel
makes one more read, `GET work_items/<id>?fields=subtype`, and says it works with user stories instead
of showing an error.

## Deploy to SDP

`.github/scripts/bundle-extensions.sh` packages this plugin as `bundles/sidebar-story-readiness.zip`, and CI publishes
it in the `extension-bundles` artifact. A shared space admin deploys it as an SDP external action, which is
a technical preview. OpenText's [external actions documentation](https://admhelp.microfocus.com/valueedge/en/latest/Online/Content/AdminGuide/external-actions-overview.htm) has the current steps.

Once deployed, **Story Readiness** appears in the sidebar of a story's details in the Backlog module.

## Develop

```sh
pnpm --dir extensions/sidebar/story-readiness test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/story-readiness bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=story-readiness-readme).
