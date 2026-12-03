---
name: config
description: Configure the sdd pipeline — model and effort per agent, disabled agents, local review and security review, default pipeline size, limits. Edits ~/.claude/sdd.json or <repo>/.claude/sdd.json.
argument-hint: "[show | <key> <value> [--project]]"
allowed-tools: Bash(sdd-config *)
disable-model-invocation: true
---

Configure the sdd pipeline for the user. All reads and writes go through the
`sdd-config` command (on the Bash PATH while this plugin is enabled). It
validates every value and writes atomically. Never edit the JSON files by hand.

User input (optional): $ARGUMENTS

## Fast paths
- Empty input or `show` → run `sdd-config show` and print its table, then ask
  whether they want to change something (continue with the menu below).
- `<key> <value> [--project]` → run `sdd-config set <key> <value> [--scope project]`,
  then `sdd-config get <key>` and report the result. Done.
- `help` → run `sdd-config help` and show it.

## Menu (question dialogs)
1. Run `sdd-config show` and keep the table to show current values in the
   option descriptions.
2. Ask **scope**: `User — ~/.claude/sdd.json (your defaults everywhere)` or
   `Project — <repo>/.claude/sdd.json (this repo, overrides yours; commit it to
   share with the team)`.
3. Ask **what to change** (multi-select): Models per agent · Effort per agent ·
   Disable/enable agents · Review & security · Default pipeline size · Limits ·
   Teaching explanations.
4. For each selection, ask only what it needs. A dialog takes up to 4
   questions, so batch them:
   - **Models:** first ask which agents to change (multi-select, show each
     one's current model). Then one question per chosen agent, up to 4 per
     dialog, options `haiku`, `sonnet`, `opus`, `fable` (the user can type
     `inherit` via Other). Put the current value first, marked "(current)".
   - **Effort:** same pattern with `low`, `medium`, `high`, `xhigh` (`max` and
     unsetting via Other).
   - **Disable/enable:** one multi-select of the optional agents (explorer,
     spec-writer, task-planner, architect, designer, test-author, reviewer,
     archivist; split across two questions if needed). Selected = disabled.
     Explain that implementer and verifier always run.
   - **Review & security:** two questions. Local review: `none — rely on PR
     review`, `auto`, `light`, `standard`/`deep` (via Other). Security review:
     `sensitive-only`, `never — rely on PR review`, `always`.
   - **Pipeline size:** `auto (recommended)`, `tiny`, `small`, `standard`,
     `full`.
   - **Limits:** ask which, then take the number (verifyCycles 1–10,
     reviewFixRounds 0–5, artifactMaxLines 30–1000, turnLimitRetries 0–3).
   - **Teaching:** on (explains decisions, more output) / off (leaner).
5. Apply each answer with `sdd-config set <key> <value> --scope <scope>`
   (`disabled` takes a comma list; an empty selection is `sdd-config set
   disabled "" --scope <scope>`). If a command fails, show its error and ask
   again for that value only.
6. Finish with `sdd-config show` and a one-line summary of what changed and in
   which file.

## Notes to give the user when relevant
- Precedence: run flags > project file > user file > plugin defaults. A project
  that needs local reviews can set `review.local` and `review.security` even if
  the user file turns them off.
- Per run, without touching config: `/sdd:run … --size small --review light
  --security --skip archivist`.
- In their own terminal (outside Claude Code) the same interactive menu runs
  with `node "${CLAUDE_PLUGIN_ROOT}/bin/sdd-config"`. Offer the alias
  `alias sdd-config='node "${CLAUDE_PLUGIN_ROOT}/bin/sdd-config"'` for their
  shell profile, and mention the path changes when the plugin updates (run
  `/sdd:config` again to get the new one).
