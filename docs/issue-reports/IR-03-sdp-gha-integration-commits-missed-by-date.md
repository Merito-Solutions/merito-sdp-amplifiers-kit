# IR-03: Some commits are never sent to SDP

| | |
| --- | --- |
| **Status** | Workaround in place |
| **Component** | [opentext/sdp-github-actions-integration](https://github.com/opentext/sdp-github-actions-integration) v26.4.0 |
| **First seen** | 2026-12-11 |
| **Last updated** | 2026-12-11 |
| **SDP defect** | #20007 |
| **Workaround** | Repository merges with **Rebase and merge** only |

## Summary

The integration sends a branch's commits to SDP by commit date, so commits made before the previous build
started are never sent, even when they reach `main` later. Those commits don't trace to their work items.

## What happened

Two merged commits never appeared in SDP, while other commits from the same pull requests did:

| Commit | Committed (UTC) | What the integration asked for | Result |
| --- | --- | --- | --- |
| `qs#22007` (first commit on its branch) | 04:50:30 | Branch: none (first build at 04:50:36 only sets the starting point) | Not sent |
| `defect#21016` (merged after another PR) | 05:49:40 | Main: commits since 06:06:51 (previous main build) | Not sent |

Separately, one merge to `main` sent no commits at all, including its own merge commit, and logged no
"Injecting commits" line. We haven't explained that one yet (see Notes).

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

## Suggested fix

Select commits by history rather than date: for example, the commits between the previous build's head SHA
and the current one (GitHub's compare API), or the commits in the push or pull request that triggered the
run.

## Notes

- **2026-12-11**: Report created. Workaround: repository switched to Rebase and merge only. Still
  investigating the merge run that sent no commits; one possibility is that it took its own build as the
  "previous" build.
