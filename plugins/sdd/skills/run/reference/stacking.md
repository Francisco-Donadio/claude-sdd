# Stacked PRs — read only when the task-planner proposes a stack or `--stack` was passed

A large ticket can ship as a **stack**: ordered branches in one repo, each off
the previous one, each its own small PR. Only `standard` and `full` profiles
stack. `--no-stack` → always a single PR.

The user approves or rejects the stack at **Checkpoint 2**. That approval is the
user's explicit request (PRINCIPLES §6) for YOU to **create local branches and
make one local commit per slice**. It does NOT authorize pushing or opening PRs:
that stays with `/sdd:publish-stack`. Say this plainly in the Checkpoint 2 prompt.

On approval, write `<feature-folder>/stack.md`:

```
# Stack: <feature-slug>
ticket: <ticket id + URL, or none>

## <repo name>  (path: <abs repo path>; base: <PR base branch>)
| # | branch | parent | tasks | status | PR |
|---|--------|--------|-------|--------|----|
| 1 | ABC-123-1-schema | main | T1–T3 | planned | |
| 2 | ABC-123-2-service | ABC-123-1-schema | T4–T6 | planned | |

## Merge order
<repo A> stack before <repo B> (only when the change spans repos)
```

- **Branch names:** with a ticket → `<ticket-id>-<k>-<kebab-slice-name>` on EVERY
  slice. A `Branch naming` config value wins. Without a ticket → the repo's
  `git log` convention with a `-<k>-` index (e.g. `feature/<slug>-1-schema`).
- **Base:** the config's `PR base branch`, else the default branch
  (`gh repo view --json defaultBranchRef -q .defaultBranchRef.name`). If unsure,
  ask at Checkpoint 2.
- **Status values:** `planned` → `committed` → `pushed` → `pr-open` → `merged`.
- Cross-repo work gets one table per repo plus `## Merge order`.

## Running the slices
Before slice 1, confirm the repo's working tree is clean (stop and ask if not)
and the base branch is up to date with origin. Then for slice k, in order (never
in parallel):
1. `git checkout -b <slice-k branch>` off slice k-1's branch (slice 1 off the
   base). Update `stack.md`.
2. Run test-author, implementer, review, verifier scoped to slice k: pass the
   slice id and task ids and tell them to touch only those tasks. The verifier
   checks the FRs of slices 1..k and runs the full suite once. The same
   `limits.verifyCycles` loop applies per slice.
3. On PASS, stage the slice's changes (never `.agent-work/`) and make ONE local
   commit with a single-line Conventional Commits subject. Set status
   `committed`.
4. Relay `slice k/N committed on <branch>` and continue without a checkpoint. If
   a slice fails after the allowed cycles, stop: earlier slices stay committed,
   and you report the blocker.
5. If a later slice needs a change in an earlier one, do NOT rewrite history.
   Ask the user: amend (with `git rebase --update-refs`) or put it in the
   current slice.

At closeout, tell the user: "run `/sdd:publish-stack <feature-slug>` from
`<repo>` to push the stack and open the PRs."
