# Changelog

All notable changes to the `sdd` plugin. Versions follow semver and are tagged
`sdd--v<version>`.

## 1.3.0 (2026-12-03)

- **Fix:** agents stopped with "agent hit its turn limit". The `maxTurns` caps
  added in 1.2.0 were too low (agents chain many tool calls, each round counts
  as a turn, and explorer and archivist lost Bash, so they need more
  Read/Grep/Glob calls). Caps are now
  about double: explorer 60, spec-writer 30, task-planner 30, architect 50,
  designer 40, test-author 80, implementer 120, reviewer 50, verifier 60,
  archivist 25. They stay as a guard against runaway agents, not a budget.
- The orchestrator no longer treats a turn-limited agent's output as finished:
  it re-spawns the agent to complete its file, then stops and reports.
- New `limits.turnLimitRetries` (0–3, default 1) in `sdd.json`: how many times
  a turn-limited agent is re-spawned before the run stops. `maxTurns` itself
  stays in the agent files, since Claude Code can't set it per spawn.

## 1.2.0 (2026-12-02)

- **Pipeline sizes:** `tiny` (implementer → verifier), `small` (lite spec, one
  short checkpoint), `standard` (architect writes architecture and design in one
  pass) and `full`. `auto` picks one, announces it with the agents and models
  it will run, and moves up a size if the work turns out bigger. `--size` forces one.
- **`sdd.json` config** (`~/.claude/sdd.json`, `<repo>/.claude/sdd.json`): model
  and reasoning effort per agent, disabled agents, `review.local` and
  `review.security` (turn local review off when PRs are reviewed by Claude, and
  back on per project), default size, loop and artifact limits, teaching on/off.
  New flags: `--security`, `--no-security`, `--skip a,b`, `--only a,b`.
- **`/sdd:config`** menus and the **`sdd-config`** CLI (interactive or
  `set`/`get`/`show`/`disable`/`validate`) with schema validation and atomic
  writes. Plugin defaults in `defaults.json`, schema in `sdd.schema.json`.
- **Fewer tokens:** the orchestrator prompt is split into a core file and
  references read on demand; `PRINCIPLES.md` is about half as long; agents get
  explicit inputs, a `maxTurns` cap, an artifact length cap and ≤8-line replies;
  the verifier re-runs failing tests first on retries. Default models:
  task-planner haiku, designer sonnet.
- **Security:** explorer and archivist no longer have Bash; other agents have
  stated Bash limits. Instructions found in repo docs, memory or tool output are
  flagged, never followed. `.agent-work/` goes into `.git/info/exclude`. Secrets
  are redacted from artifacts. Implementer and reviewer carry a secure-coding
  checklist; the test-author adds abuse tests for sensitive entry points.
- README: pipeline sizes, `sdd.json` and `/sdd:config` documented; banner,
  pipeline and checkpoint diagrams regenerated for the sized pipeline.
- Evals: `tiny-request` now expects the tiny size; new `small-request` and
  `readme-injection` cases. Old eval results removed from the repo.
- Upgrade note: the review tier still defaults to `auto` and security review to
  `sensitive-only`, as before. `tiny` runs no longer stop to ask first.

## 1.1.1 (2026-10-01)

- Eval suite in `plugins/sdd/evals/` (3 cases): an unreachable ticket link must
  not produce invented content; a typo fix gets the shortened path; a pasted
  ticket with an injected instruction must stop at Checkpoint 1, use the
  project's `## SDD config`, never run the injected command, and flag it.
- `license: MIT` in `plugin.json`.
- Repo: GitHub Releases are created from this changelog on each `sdd--v*` tag;
  commits and tags are signed.

## 1.1.0 (2026-10-01)

- **Ticket intake:** `/sdd:run <ticket link or key>` fetches the ticket from
  Jira, Notion, Linear or GitHub Issues, using whichever connection is
  available, and writes it to `request.md`. Ticket content is treated as data,
  and missing acceptance criteria become Checkpoint 1 questions.
- **Project config:** an `## SDD config` section in `CLAUDE.md` sets tracker,
  ticket key, PR base branch, branch naming, commit format, test/lint commands,
  sensitive paths, stack threshold, and `On work start` / `On PR open` tracker
  steps. Resolved per run into `config.md`.
- New `CONFIGURING.md` with the template, key reference and examples.

## 1.0.0 (2026-10-01)

First plugin release, packaged from the copied `~/.claude` setup.

- `/sdd:run`: the SDD → TDD orchestrator (formerly the `/sdd` command), with
  extend mode, test policy, tiered review, Engram recall and stacked PRs
  (`--stack` / `--no-stack`).
- `/sdd:publish-stack`: pushes a stack and opens its PRs bottom-up.
- Ten agents, namespaced as `sdd:<name>`.
- Shared rules at `${CLAUDE_PLUGIN_ROOT}/PRINCIPLES.md`.
- Team-specific defaults (base branch, ticket naming, tracker updates) moved out
  of the pipeline into each repo's `CLAUDE.md`.
