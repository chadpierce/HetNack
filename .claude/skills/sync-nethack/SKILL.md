---
name: sync-nethack
description: Check or merge official NetHack updates into HetNack through the fork, assess custom-code impact, and obtain Chad's review before merging major features.
---

# Sync NetHack into HetNack

## Pin the two revisions

Work from the repository root. Check `git remote -v` including every push URL.
Use only the HetNack origin at `git@github.com:chadpierce/HetNack.git` or its
HTTPS equivalent. Query the comparison endpoint on the fork. The official
branch is on the left, so its exact tip is the response's `base_commit.sha`.

```sh
git fetch --no-tags origin refs/heads/NetHack-5.0:refs/remotes/origin/NetHack-5.0 &&
fork=$(git rev-parse refs/remotes/origin/NetHack-5.0) &&
url=https://api.github.com/repos/chadpierce/HetNack/compare/NetHack:NetHack-5.0...NetHack-5.0 &&
tip=$(curl -fsS "$url" | python3 -c 'import json,sys; print(json.load(sys.stdin)["base_commit"]["sha"])') &&
git fetch --no-tags origin "$tip" &&
base=$(git merge-base "$fork" "$tip")
```

Continue only after every command succeeds. If the tip is already an ancestor
of the fork, report that HetNack is current and finish.

## Review both sides before merging

- Read the incoming commits (`git log --oneline "$fork..$tip"`) and their
  patches. Compare `git diff --find-renames "$base" "$tip"` with
  `git diff --find-renames "$base" "$fork"` to identify upstream changes
  and existing fork customizations. Consult fork-side history for intent.
- Trace overlap through callers, shared data, save formats, build options,
  and tests as relevant. Disjoint files can change the same behavior.
  For each affected customization, describe the consequence, the proposed
  resolution, and how to verify that the fork feature still works.
- Pause **before merging** if the batch introduces a major feature, such as a
  new gameplay system, substantial rules change, or save compatibility change.
  Also pause if preserving a customization requires a design choice or its
  impact is unclear. Give Chad the two pinned revisions, a short account of
  the changes, and the proposed handling. Wait for his explicit decision on
  that batch. A general request to sync starts the review.
- For a check-only request, return the assessment here. For an authorized sync,
  routine updates can proceed once custom behavior is accounted for.

## Integrate the reviewed commits

Start in a clean checkout on `NetHack-5.0` at the pinned fork revision. A
separate worktree can preserve unrelated local work. If the integration branch
has advanced, reassess against its new tip and renew review for any new major
feature or changed custom-code decision. Use the reviewed official SHA.

```sh
git merge --no-ff --no-commit "$tip"
```

Inspect the staged diff against the fork parent and resolve conflicts in line
with the reviewed behavior. If the merge reveals a new tradeoff, pause before
committing. Build for the affected platform and run checks covering incoming
changes and impacted fork features. Investigate failures before publishing.
Commit the merge and push to `origin`'s `NetHack-5.0` for a requested sync.
If the push loses a race, fetch the new fork tip and repeat the impact review
and checks before retrying. Report the integrated revisions, handling of any
fork customizations, test results, and published commit.
