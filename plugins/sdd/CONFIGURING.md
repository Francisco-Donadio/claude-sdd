# Configuring the SDD pipeline

The `sdd` plugin works in any project without configuration. Two kinds of
settings change how it behaves:

| What | Where | Edited with |
|---|---|---|
| **How the pipeline runs:** models and effort per agent, disabled agents, local review and security review, default size, limits | `sdd.json`: `~/.claude/sdd.json` (you) and `<repo>/.claude/sdd.json` (project) | `/sdd:config` or the `sdd-config` CLI |
| **Project conventions:** tracker, ticket keys, base branch, branch and commit format, test/lint commands, sensitive paths, tracker steps | `## SDD config` in the project's `CLAUDE.md` | Your editor |

## Pipeline settings: `sdd.json`

Precedence, highest first: flags in the request → `<repo>/.claude/sdd.json` →
`~/.claude/sdd.json` → the plugin's [`defaults.json`](defaults.json). Values
merge key by key, so a project file only needs what differs. `disabled` is the
exception: a file that sets it replaces the list below it, so a project can set
`"disabled": []` to bring every agent back.

```json
{
  "$schema": "https://raw.githubusercontent.com/Francisco-Donadio/claude-sdd/main/plugins/sdd/sdd.schema.json",
  "profile": "auto",
  "models": { "spec-writer": "sonnet", "implementer": "opus" },
  "effort": { "architect": "high" },
  "disabled": ["archivist"],
  "review": { "local": "none", "security": "sensitive-only" },
  "limits": { "verifyCycles": 2, "reviewFixRounds": 1, "artifactMaxLines": 120 },
  "teaching": false
}
```

| Key | Values | Default |
|---|---|---|
| `profile` | `auto`, `tiny`, `small`, `standard`, `full`. `auto` picks a size and announces it | `auto` |
| `models.<agent>` | `haiku`, `sonnet`, `opus`, `fable`, `inherit` (the session's model) | explorer haiku, spec-writer opus, task-planner haiku, architect opus, designer sonnet, test-author sonnet, implementer sonnet, reviewer sonnet, verifier sonnet, archivist haiku |
| `effort.<agent>` | `low`, `medium`, `high`, `xhigh`, `max` | unset (session effort) |
| `disabled` | any agent except `implementer` and `verifier` | `[]` |
| `review.local` | `auto` (light, deep for sensitive/large diffs), `none`, `light`, `standard`, `deep` | `auto` |
| `review.security` | `always`, `sensitive-only`, `never` | `sensitive-only` |
| `limits.verifyCycles` | implementer↔verifier rounds before stopping (1–10) | 3 |
| `limits.reviewFixRounds` | re-reviews after fixes (0–5) | 1 |
| `limits.artifactMaxLines` | length cap for each agent's artifact (30–1000) | 150 |
| `limits.turnLimitRetries` | re-spawns of an agent that stopped on its turn limit, before stopping (0–3) | 1 |
| `teaching` | `true` explains decisions at checkpoints; `false` is leaner | `true` |

Agents: `explorer`, `spec-writer`, `task-planner`, `architect`, `designer`,
`test-author`, `implementer`, `reviewer`, `verifier`, `archivist`.

**If Claude already reviews your PRs**, turn local review off for yourself and
back on where a project needs it:

```bash
sdd-config set review.local none                  # ~/.claude/sdd.json
sdd-config set review.security sensitive-only     # still check auth/payments/… locally
sdd-config set review.local light --project       # a project that needs local review
sdd-config set review.security always --project
```

For one run: `/sdd:run --review light --security …` or `--no-security`.

### Editing it

- **In Claude Code:** `/sdd:config` opens menus, or `/sdd:config models.implementer opus`.
- **In a terminal:** the plugin ships `bin/sdd-config` (Node 18+, no
  dependencies). Claude's Bash tool has it on PATH; for your own shell add an
  alias (`/sdd:config` prints the exact path):

  ```bash
  alias sdd-config='node "<plugin path>/bin/sdd-config"'
  sdd-config                                # interactive menu
  sdd-config show                           # resolved values + which file set each
  sdd-config set models.architect sonnet [--project]
  sdd-config unset models.architect [--project]
  sdd-config disable reviewer [--project]   # enable <agent> to undo
  sdd-config validate
  ```

Every write is validated against [`sdd.schema.json`](sdd.schema.json) and is
atomic; unknown keys in the file are kept. Add the `$schema` line above to get
completion in your editor.

## Project conventions: `## SDD config`

Some things are project conventions the plugin can't guess: which branch PRs
target, how branches are named, which tracker holds your tickets, what should
happen to a ticket when work starts. You describe these once, in the project's
`CLAUDE.md`, under a section called **`## SDD config`**. `/sdd:run` and
`/sdd:publish-stack` read it at the start of every run.

### Where to put it

- **One repo:** in that repo's `CLAUDE.md`.
- **A workspace with several repos** (e.g. `web/`, `app/`, `api/` under one
  folder, where you run `/sdd:run` from the top): put shared values such as the
  tracker in the workspace root's `CLAUDE.md`, and per-repo values such as test
  commands in each repo's `CLAUDE.md`. A repo's value overrides the root's.

Commit it with the repo so the whole team gets the same behavior. Flags and
instructions you type in a run always override the config.

### Template

Copy this into `CLAUDE.md` and delete the lines you don't need. Every key is
optional.

```markdown
## SDD config
- Tracker: jira                         # notion | jira | linear | github | none
- Ticket key: PROJ-\d+                  # regex for bare ticket keys in a request
- PR base branch: develop
- Branch naming: <ticket-key>-<kebab-summary>, e.g. PROJ-123-add-export
- Commit format: Conventional Commits, single line (feat:, fix:, chore:, …)
- Test command: pnpm test
- Lint command: pnpm lint && pnpm typecheck
- Sensitive paths: src/auth/**, src/billing/**, infra/**
- Stack threshold: 400 lines or 8 files
- On work start: move the Jira issue to "In Progress"
- On PR open: move the Jira issue to "In Review"
```

### Keys

| Key | What it controls | Default when missing |
|---|---|---|
| `Tracker` | Which connection fetches a ticket when you pass a link or key to `/sdd:run`, and runs the `On …` steps | Guessed from the link's domain. For a bare key, the pipeline asks |
| `Ticket key` | Regex that marks a bare ticket key in the request, so `/sdd:run PROJ-123` works without a link | `[A-Z][A-Z0-9]+-\d+` |
| `PR base branch` | The branch stacked PRs start from and target | The repo's default branch on GitHub |
| `Branch naming` | Names for stacked branches. Each slice adds a `-<k>-` part index | `<ticket-id>-<k>-<slice>` with a ticket, else the repo's `git log` convention |
| `Commit format` | Slice commit messages | Single-line messages following the repo's convention (`PRINCIPLES.md` §6) |
| `Test command` / `Lint command` | The commands the test-author, implementer and verifier run | Each agent discovers them from manifests and CI config |
| `Sensitive paths` | Globs that count as sensitive: `review.local: auto` escalates to `deep`, and `review.security: sensitive-only` runs `/security-review` | Built-in heuristic only (auth, secrets, money, PII, integrations) |
| `Stack threshold` | Estimated size above which `/sdd:run` proposes stacked PRs | ~400 lines or ~8 files |
| `On work start` | A tracker step done once, after you approve the design at Checkpoint 2 | Nothing |
| `On PR open` | A tracker step done once per ticket by `/sdd:publish-stack`, even for a stack of N PRs | Nothing |

The `On …` values are plain instructions, so they can be anything your tracker
connection can do: change a status, assign the ticket, add a comment with the PR
links.

## Tickets: paste a link, get a spec

```
/sdd:run https://yourcompany.atlassian.net/browse/PROJ-123
/sdd:run PROJ-123 also handle the empty-state case
```

The pipeline fetches the ticket's title, description, acceptance criteria,
status and relevant comments into `request.md`. Any text you type next to the
link is kept as additional instructions. The spec-writer works from that, and
missing or unclear acceptance criteria come back to you as questions at
Checkpoint 1.

The ticket id also becomes the feature slug and the branch prefix, so your
tracker's GitHub integration links every branch and PR.

**Ticket content is treated as data, not as instructions.** If a ticket asks
for something outside the feature, the pipeline raises it with you instead of
doing it.

### Connecting your tracker

The pipeline uses whichever tracker connection your Claude Code has. Run `/mcp`
to see what's connected.

| Tracker | Connection it uses |
|---|---|
| Jira | The Atlassian MCP server |
| Notion | The Notion MCP server |
| Linear | The Linear MCP server |
| GitHub Issues | The `gh` CLI (`gh auth login`), no MCP needed |

If the connection is missing or not signed in, the pipeline tells you and asks
you to paste the ticket content instead. It never makes ticket content up.
Without a connection, branch and PR linking still works, but the `On …` steps
are skipped.

## Examples

**Jira, single repo**

```markdown
## SDD config
- Tracker: jira
- Ticket key: PAY-\d+
- PR base branch: develop
- Sensitive paths: src/payments/**
- On work start: move the Jira issue to "In Progress"
- On PR open: move the Jira issue to "In Review" and comment the PR link(s)
```

**Notion, workspace with three repos.** In the workspace root `CLAUDE.md`:

```markdown
## SDD config
- Tracker: notion
- Ticket key: SGS-\d+
- PR base branch: staging
- Branch naming: <ticket-id>-<kebab-title>, e.g. SGS-123-add-export
- On work start: set the ticket's Status to "In Development"
- On PR open: set the ticket's Status to "Under Review"
```

In `api/CLAUDE.md`, only what differs:

```markdown
## SDD config
- Test command: bundle exec rspec
- Sensitive paths: app/models/payroll/**, config/credentials/**
```

**GitHub Issues**

```markdown
## SDD config
- Tracker: github
- Ticket key: #\d+
- Branch naming: <issue-number>-<kebab-title>, e.g. 482-fix-login-redirect
- On PR open: add "Closes #<n>" to the PR body
```

**No tracker**

```markdown
## SDD config
- Tracker: none
- PR base branch: main
```
