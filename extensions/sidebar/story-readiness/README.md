# Story Readiness

A sidebar plugin for OpenText Core Software Delivery Platform (SDP) that checks whether a story is ready
to plan: it has a description, acceptance criteria, an estimate and at least one covering test. Open it
next to a story's details in the Backlog module.

## The panel

The panel shows **Ready** or **Not ready**, how many rules passed, and a checklist with each rule's
status (**Pass** or **Fail**), what it found and, for a failed rule, a suggested fix. Selecting another
story re-checks it without reloading the panel. **Refresh** reloads the story after you edit it.

> **In development.** One-click fixes for missing acceptance criteria and estimates are next.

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

## What it reads

When you select one story, the panel makes two REST reads with your SDP session. It never writes.

| Request | Why |
|---|---|
| `GET stories/<id>?fields=id,name,description,story_points,phase` | The text and estimate the checks look at |
| `GET tests?query="covered_content EQ {id EQ <id>}"&limit=1` | The number of tests that cover the story, from `total_count` |

Selecting another story re-checks without reloading the panel. If a read fails, the panel shows SDP's
HTTP status and error code.

## Deploy to SDP

1. Run `.github/scripts/bundle-extensions.sh` from the repo root to get
   `bundles/sidebar-story-readiness.zip`. CI also publishes it in the `extension-bundles` artifact.
2. In SDP, a shared space admin opens **Settings > Management > External action editor** and uploads the
   zip with **Upload Bundle**. External actions are a technical preview in SDP.
3. Open a story's details in the Backlog module and open **Story Readiness** from the sidebar.

## Develop

```sh
pnpm --dir extensions/sidebar/story-readiness test     # or pnpm test from the repo root
pnpm --dir extensions/sidebar/story-readiness bundle   # builds dist/ for upload
```

Tests use the SDK's mocked SDP (`@merito-sdp-amplifiers/sdk/testing`), so they need no tenant.

For help getting Amplifiers running in your own SDP, contact [Merito](https://www.merito.com/?utm_source=github&utm_medium=referral&utm_campaign=merito-sdp-amplifiers-kit&utm_content=story-readiness-readme).
