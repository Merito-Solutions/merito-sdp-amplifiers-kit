# IR-03: Some commits are never sent to SDP

| | |
| --- | --- |
| **Status** | Partial workaround |
| **Component** | [opentext/sdp-github-actions-integration](https://github.com/opentext/sdp-github-actions-integration) v26.4.0 |
| **First seen** | 2026-12-11 |
| **Last updated** | 2026-12-12 |
| **SDP defects** | #20007 (commit dates), #22009 (current build taken as previous) |
| **Workaround** | **Rebase and merge** only, for the first mechanism. None known for the second |

## Summary

The integration sends a branch's commits to SDP by commit date, measured from the previous build's start.
We've found two ways this loses commits for good, so they never trace to their work items:

1. **Commit dates:** commits made before the previous build started are never sent, even when they reach
   `main` later. Rebase and merge works around this.
2. **Current build taken as previous:** sometimes the action measures from the *current* build, so the
   commit that triggered the run is skipped. Nothing is logged, and a rerun doesn't recover it.

## What happened

Two merged commits never appeared in SDP, while other commits from the same pull requests did:

| Commit | Committed (UTC) | What the integration asked for | Result |
| --- | --- | --- | --- |
| `qs#22007` (first commit on its branch) | 04:50:30 | Branch: none (first build at 04:50:36 only sets the starting point) | Not sent |
| `defect#21016` (merged after another PR) | 05:49:40 | Main: commits since 06:06:51 (previous main build) | Not sent |

Separately, one merge to `main` sent no commits at all, including its own merge commit, and logged no
"Injecting commits" line. We reproduced this on 2026-12-12; see
[Second mechanism](#second-mechanism-current-build-taken-as-previous).

## What we expected

Every commit that reaches `main` appears in SDP, linked to the work item in its message.

## Steps to reproduce

1. On a feature branch, make a commit, then open a pull request (the branch's first CI run).
2. Meanwhile, merge another pull request to `main`.
3. Merge the first pull request with a merge commit.
4. The feature branch's commit is not in SDP: it predates both the branch's first build and the latest
   `main` build.

## Root cause (our analysis)

On each CI run the action finds the pipeline's previous build and lists the branch's commits through the
GitHub API with `since=<previous build start time>` (`collectSCMData` → `GitHubClient.getCommitIds`
→ `repos.listCommits`). GitHub's `since` filters on commit date, so a commit's position in history doesn't
matter, only its timestamp. Two gaps follow:

- The first build of any pipeline (each branch has its own child pipeline) has no previous build, so
  nothing is sent. Commits made before that build are never re-examined on that branch.
- When an older commit is merged, the `main` run only asks for commits dated after the previous `main`
  build.

## Workaround

The repository allows **Rebase and merge** only; merge commits and squash merges are disabled. GitHub's
rebase merge re-creates each commit on `main` with the merge time as its commit date, so the next `main`
run picks all of them up, each with its own work item prefix.

Trade-offs:

- Rebased commits get new SHAs. If the branch run already sent the original, SDP may list both.
- No merge commits on `main`, which keeps history linear.

## Second mechanism: current build taken as previous

Found on 2026-12-12 while following our own setup guide on a fresh, private repository with Rebase and merge
only. Times are UTC.

| Time | Event |
| --- | --- |
| 08:42 | First `main` build (sets the starting point) |
| 08:51:00 | Commit A rebase-merged to `main` |
| 08:51:01.8 | SDP build for commit A's CI run starts |
| 08:51:1x | The integration's `in_progress` run for commit A logs no "Injecting commits" line: nothing is sent |
| 08:55:39 | Commit B rebase-merged to `main` |
| 08:55:4x | With debug logging on, the run for commit B logs `Getting commits since '…T08:51:01.828Z'` and sends only commit B |

Commit A is never sent. The 08:42 build was in SDP throughout, so a previous build existed.

**Our analysis.** `getLatestPreviousBuild` (`src/eventHandler.ts`, v26.4.0) sorts the job's builds by start
time and returns the first one whose `build_ci_id` differs from the current workflow run ID:

```ts
if (ciBuild.build_ci_id !== currentBuildCiId) {
  return ciBuild;
}
```

`currentBuildCiId` is a number. If SDP returns `build_ci_id` as a string, this strict comparison is always
true, and the newest build is returned even when it's the current one. Whether the current build is
already in SDP when the query runs depends on timing, which would explain why this happens only sometimes.
When it is, `since` becomes the current build's start, which is always later than the commit that
triggered the run, so no commits are found and nothing is logged. The next run measures from that build,
so the commit is skipped for good.

We haven't confirmed the type of `build_ci_id` in the REST response; the behavior above matches it.

**Workaround.** None known. Rebase and merge doesn't help, and rerunning the integration doesn't recover the
commit.

## Suggested fix

For the second mechanism, compare the IDs as strings, for example
`String(ciBuild.build_ci_id) !== String(currentBuildCiId)`.

For both, select commits by history rather than date: for example, the commits between the previous build's head SHA
and the current one (GitHub's compare API), or the commits in the push or pull request that triggered the
run.

## Notes

- **2026-12-12**: Reproduced the merge that sent no commits and identified a second mechanism (SDP defect
  #22009): the action can take the current build as the previous one, so the triggering commit is never
  sent. Rebase and merge doesn't prevent it. The workaround for the first mechanism stays in place.
- **2026-12-11**: Report created. Workaround: repository switched to Rebase and merge only. Still
  investigating the merge run that sent no commits; one possibility is that it took its own build as the
  "previous" build.
