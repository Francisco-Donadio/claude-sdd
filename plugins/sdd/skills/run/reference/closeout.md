# Closeout — read after the verifier passes

1. **Checkpoint 3 (`full` only):** offer to run the project's app-launch skill
   (e.g. `/verify` or `/run`, if one exists) to see the feature working. Skip if
   declined or not applicable.
2. **Archive** at `<workspace-root>/.agent-work/archive/<feature-slug>.md`:
   - `standard` / `full` with the archivist enabled → spawn **archivist**.
   - `small`, or archivist disabled → write it yourself, ≤15 lines: feature +
     date, what was built, files changed, verification verdict (and
     `tests: skipped (<reason>)` if so), review/security tiers that ran,
     follow-ups.
   - `tiny` → no archive; the final summary is the record.
   - Extend mode → add a `## Extension <date>` section instead of overwriting.
3. **Cleanup — only after a successful closeout.** Delete exactly these files
   from `<feature-folder>` if present: `request.md`, `config.md`, `memory.md`,
   `exploration.md`, `tasks.md`, `tests.md`, `implementation.md`, `review.md`,
   `verification.md`. KEEP `spec.md`, `architecture.md`, `design.md`,
   `stack.md`, and the archive. In `tiny`, remove the now-empty feature folder
   with `rmdir` (never `rm -rf`). Never touch `.agent-work/archive/`. If the run
   failed or was abandoned, skip cleanup and leave everything for debugging.
4. **Final message:** what changed (files), verification verdict, which stages
   ran / were skipped and why, which files were removed and kept, and any
   follow-ups. With a stack, the `/sdd:publish-stack` command (see stacking.md).
   No separate Engram save: the session's memory protocol handles it.
