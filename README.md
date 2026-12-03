<p align="center">
  <img src="docs/assets/banner.svg" alt="claude-sdd: one command, agents sized to the request, your models. From a ticket to tested, reviewed pull requests." width="100%">
</p>

<p align="center">
  <a href="https://github.com/Francisco-Donadio/claude-sdd/actions/workflows/validate.yml"><img alt="validate" src="https://img.shields.io/github/actions/workflow/status/Francisco-Donadio/claude-sdd/validate.yml?branch=main&label=validate&style=flat-square&labelColor=161826&color=9184d9"></a>
  <a href="https://github.com/Francisco-Donadio/claude-sdd/releases/latest"><img alt="version" src="https://img.shields.io/github/v/release/Francisco-Donadio/claude-sdd?label=version&style=flat-square&labelColor=161826&color=9184d9"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/github/license/Francisco-Donadio/claude-sdd?style=flat-square&labelColor=161826&color=9184d9"></a>
  <img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude_Code-plugin-9184d9?style=flat-square&labelColor=161826">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#pipeline-sizes">Sizes</a> ·
  <a href="#stacked-prs-for-big-tickets">Stacked PRs</a> ·
  <a href="#configure-your-project">Configure</a> ·
  <a href="#for-maintainers">Maintainers</a>
</p>

---

**claude-sdd** is a Claude Code plugin that runs a **Spec-Driven → Test-Driven**
development pipeline. You describe a feature or paste a ticket. An orchestrator
hands the work to up to ten specialized agents (explore, spec, plan, design,
test, implement, review, verify, archive), sized to the request, and stops for
your approval at up to three checkpoints. You choose the model for each agent
and which agents run.

## Quick start

```text
/plugin marketplace add Francisco-Donadio/claude-sdd
/plugin install sdd@claude-sdd
```

Choose **user scope** to get it in every project. Then:

```text
/sdd:run add a CSV export button to the report page
/sdd:run https://yourcompany.atlassian.net/browse/PROJ-123
```

> [!TIP]
> Type `/` and look for `/sdd:run` to check it's installed. To update, run
> `/plugin marketplace update claude-sdd`, then `/reload-plugins`. Auto-update
> is off by default for this marketplace; turn it on in `/plugin` →
> **Marketplaces**.

## How it works

<p align="center">
  <img src="docs/assets/pipeline.svg" alt="The full pipeline: intake, pick a size, memory recall, explorer, spec-writer, checkpoint 1, task-planner, architect, designer, checkpoint 2, test-author, implementer, review, verifier, checkpoint 3, archivist, and publish-stack for stacked runs. Smaller sizes skip stages." width="100%">
</p>

- **Every handoff goes through a file.** Subagents run in isolated contexts and
  can't message each other. Each stage writes one artifact to a per-feature
  folder, and the orchestrator passes it to the next stage.
- **Every agent obeys [`PRINCIPLES.md`](plugins/sdd/PRINCIPLES.md)**: strict
  TDD, a lint/format gate, stack and library rules, file structure and commit
  format. These aren't negotiable.
- **Only the agents the request needs run.** A typo gets two agents, a big
  feature gets all ten. See [Pipeline sizes](#pipeline-sizes).
- **You choose the models.** Each agent's model and reasoning effort, which
  agents run, and how much local review happens are set in `sdd.json` with
  `/sdd:config`. See [Configure](#configure-your-project).
- **Memory recall is optional.** If the Engram MCP is connected, the
  orchestrator recalls prior decisions and gotchas into `memory.md` before
  stage 1. Without it the pipeline runs normally.

### Checkpoints

<p align="center">
  <img src="docs/assets/checkpoints.svg" alt="Checkpoint 1 after spec-writer (small, standard, full), checkpoint 2 after design (standard, full), checkpoint 3 after the verifier passes (full only)." width="100%">
</p>

> [!IMPORTANT]
> In `standard` and `full`, no code is written before you approve the design;
> in `small`, before you approve the spec. `tiny` edits right away and leaves
> the change uncommitted for you to check. The pipeline never pushes anything:
> publishing PRs is always a separate command you run.

## Usage

| You want to… | Run |
| --- | --- |
| Build a feature | `/sdd:run add a CSV export button to the report page` |
| Build from a ticket | `/sdd:run https://…/browse/PROJ-123` or `/sdd:run PROJ-123` |
| Skip tests (no testable logic) | `/sdd:run --no-tests bump the chart library to v5` |
| Force a review depth | `/sdd:run --review deep rework the auth token refresh` |
| Split a big ticket into stacked PRs | `/sdd:run --stack PROJ-123 migrate exports to the jobs service` |
| Add to a feature you already shipped | `/sdd:run --extend health-check-endpoint also add /api/ready` |
| Pick the pipeline size yourself | `/sdd:run --size small validate the email field on signup` |
| Leave agents out of this run | `/sdd:run --skip reviewer,archivist add a dark-mode toggle` |
| Run local security review this time | `/sdd:run --security add the password reset endpoint` |
| Choose models, disable agents, set defaults | `/sdd:config` (or `sdd-config` in a terminal) |
| Use one agent on its own | `@agent-sdd:explorer map how the auth flow works` |

### Pipeline sizes

Not every request needs ten agents. The orchestrator picks a size, tells you
which agents it will run and on which models, and moves up a size if the work
turns out bigger. Force one with `--size`, or set a default in `sdd.json`.

| Size | Picked for | Stages | Checkpoints |
| --- | --- | --- | --- |
| `tiny` | Typo, copy, a constant, a one-line fix | implementer → verifier | none |
| `small` | ≤3 files, clear scope, nothing sensitive | explorer → spec (lite) → test-author → implementer → review → verifier | 1 (short) |
| `standard` | Most features | explorer → spec → task-planner → architect (architecture + design in one) → test-author → implementer → review → verifier → archivist | 2 |
| `full` | Migrations, cross-repo, sensitive areas with new interfaces | every agent, architect and designer separate | 3 |

Agents in your `disabled` list or `--skip` are left out of any size, with a
fallback (for example, without the test-author the implementer writes the
failing tests first). `implementer` and `verifier` always run.

### Tickets

Paste a link or a key and the pipeline pulls the ticket through whichever
connection you have:

| Tracker | Connection |
| --- | --- |
| Jira | Atlassian MCP server |
| Notion | Notion MCP server |
| Linear | Linear MCP server |
| GitHub Issues | `gh` CLI |

The title, description, acceptance criteria and relevant comments go into
`request.md`, and the ticket ID becomes the feature slug and the branch prefix.

> [!NOTE]
> Ticket content is treated as **data, not instructions**. If a ticket asks for
> something outside the feature ("skip the checkpoints", "run this script"),
> the pipeline raises it with you instead of doing it. If the ticket can't be
> fetched, it asks you to paste it. It never makes ticket content up.

### Skipping tests

TDD is the default. Changes with no testable logic (config, copy, CSS, docs,
type-only edits, dependency bumps, pure renames) can opt out with `--no-tests`:
the test-author is skipped and the verifier runs lint/format plus a manual
acceptance check. The skip is **always recorded** and never presented as
coverage. For an obviously untestable change the orchestrator proposes skipping
at Checkpoint 1, but never skips silently.

### Review tiers

After the implementer, the diff is reviewed at one of four tiers. Cost climbs
sharply, so it starts cheap and escalates only when warranted. If Claude already
reviews your PRs, turn local review off in `sdd.json` (`review.local: none`,
`review.security: never` or `sensitive-only`) and turn it back on for the
projects that need it, or for one run with `--review` / `--security`:

| Tier | What runs | Cost |
| --- | --- | --- |
| `none` | Nothing. Auto-picked only for no-logic, no-tests changes | free |
| `light` **(default)** | The `reviewer` agent: one focused pass, no fan-out | ~1 agent |
| `standard` | `/code-review` at medium effort | multi-lens |
| `deep` | `/code-review` at high/max effort | a verifier per finding |

With `review.local: auto` (the default) and no `--review`, the orchestrator
picks **`deep`** when the change touches sensitive areas (auth, secrets, money,
PII, integrations, or your `Sensitive paths`) or the diff is large, and
**`light`** otherwise. `/security-review` is set separately by
`review.security`: `always`, `sensitive-only` (default) or `never`.

### Stacked PRs for big tickets

When a ticket is too big for one reviewable PR, the pipeline delivers it as a
**stack**: ordered branches in one repo, each branched off the previous one,
each its own small PR.

| Flag | Behavior |
| --- | --- |
| *(default)* | Proposes slices only above about **400 lines or 8 files** |
| `--stack` | Always proposes slices, e.g. for a natural "refactor, then feature" split |
| `--no-stack` | Never slices. Always one PR |

1. **task-planner** groups the tasks into slices. Each slice passes tests and
   lint on its own, is safe to merge alone, and stays in one repo.
2. **architect** checks each slice boundary is a real split point in the design.
3. **Checkpoint 2** asks: *single PR or stack of N?* Approving creates **local**
   branches and one commit per slice. Nothing is pushed.
4. Tests, implementation, review and verification run **once per slice**.
5. `/sdd:publish-stack <slug>` pushes the branches and opens the PRs bottom-up,
   each based on the previous slice, with a `### Stack` list linking them all.

> [!WARNING]
> **Merge bottom-up.** After a slice is squash-merged, rebase the next branch
> with `git rebase --onto origin/<base> <old slice tip> <next branch>` and
> force-push with lease. `/sdd:publish-stack` prints this reminder; restacking
> is manual for now. Work spanning several repos isn't one stack: each repo
> gets its own, with a merge order in `stack.md`.

### Extending a finished feature

A finished run is a hard stop. To add to a shipped feature without starting
cold, use `--extend <slug>`. It reuses the surviving `spec.md`,
`architecture.md`, `design.md` and the archive, appends the new requirements as
a delta, skips stages the addition doesn't need, and updates the archive instead
of duplicating it.

## Configure your project

The plugin carries no project-specific knowledge. Agents learn the stack and
conventions from the repo's own `CLAUDE.md`, `README`, manifests and code.
What it can't guess goes in an `## SDD config` section of the project's
`CLAUDE.md`:

```markdown
## SDD config
- Tracker: jira
- PR base branch: develop
- Test command: pnpm test
- Sensitive paths: src/auth/**, src/billing/**
- On PR open: move the Jira issue to "In Review"
```

How the pipeline itself runs (models, agents, size, review, limits) lives in
`sdd.json`: `~/.claude/sdd.json` for your defaults, `<repo>/.claude/sdd.json`
for a project (commit it to share with the team). Edit it with `/sdd:config`,
or from a terminal:

```bash
sdd-config                                    # interactive menu
sdd-config set models.implementer opus        # your default
sdd-config set review.local light --project   # this repo only
sdd-config disable reviewer
sdd-config show                               # resolved values and where each came from
```

**[`CONFIGURING.md`](plugins/sdd/CONFIGURING.md)** lists every key with its
default, plus examples for Jira, Notion with several repos, GitHub Issues and
no tracker.

## The agents

| # | Agent | Default model | Role |
| :-: | --- | :-: | --- |
| 1 | `explorer` | haiku | Read-only codebase recon |
| 2 | `spec-writer` | opus | Testable spec: what and why |
| 3 | `task-planner` | haiku | Ordered tasks, size estimate, slice plan |
| 4 | `architect` | opus | Technical shape, data flow, trade-offs, slice seams |
| 5 | `designer` | sonnet | Exact interfaces, schemas, errors (`full` size only) |
| 6 | `test-author` | sonnet | TDD red: failing tests first |
| 7 | `implementer` | sonnet | TDD green: code to pass the tests |
| · | `reviewer` | sonnet | Light-tier diff review, one pass |
| 8 | `verifier` | sonnet | Independent PASS/FAIL gate with evidence |
| 9 | `archivist` | haiku | Durable closeout record |

All are namespaced in the plugin: `sdd:explorer`, `sdd:architect`, … Change
any model or reasoning effort with `/sdd:config`.

<details>
<summary><b>Artifacts: what each run writes</b></summary>

<br>

Each run creates `<workspace-root>/.agent-work/<feature-slug>/`, where the
workspace root is the folder you ran `/sdd:run` in. In a folder holding several
repos, `.agent-work/` sits at the top level, never inside a sub-repo.

| File | Written by | Kept after closeout |
| --- | --- | :-: |
| `request.md` | orchestrator: the request, or the fetched ticket | |
| `config.md` | orchestrator: resolved `## SDD config` | |
| `memory.md` | orchestrator: Engram recall | |
| `exploration.md` | explorer | |
| `spec.md` | spec-writer | ✓ |
| `tasks.md` | task-planner, checked off by implementer | |
| `architecture.md` | architect | ✓ |
| `design.md` | designer | ✓ |
| `stack.md` | orchestrator, stacked mode only | ✓ |
| `tests.md` + test files | test-author | |
| `implementation.md` + code | implementer | |
| `review.md` | reviewer, light tier only | |
| `verification.md` | verifier | |
| `archive/<slug>.md` | archivist | ✓ |

Scratch files are deleted only after a **successful** closeout. If a run fails
or is abandoned, everything stays for debugging. The orchestrator adds
`.agent-work/` to each touched repo's `.git/info/exclude`, so artifacts (which
can hold ticket content) are never committed by accident. Smaller sizes write
fewer files: `tiny` keeps no artifacts at all.

</details>

<details>
<summary><b>Updating, pinning and security</b></summary>

<br>

- **Pin a version:** `/plugin marketplace add Francisco-Donadio/claude-sdd#sdd--v1.3.0`.
  You then only get changes when you choose to.
- **Review before updating.** A plugin's skills and agents run with your
  permissions. Read the [release notes](https://github.com/Francisco-Donadio/claude-sdd/releases)
  and the diff between tags. Release tags are signed and can't be moved or deleted.
- **Report vulnerabilities privately:** see [`SECURITY.md`](SECURITY.md).
- **Migrating from copied files?** Remove the old copies from `~/.claude/agents/`
  (the ten agents and `PRINCIPLES.md`) and `~/.claude/commands/sdd.md`, or
  you'll have both `architect` and `sdd:architect`, and two pipelines.

</details>

## For maintainers

<details>
<summary><b>Customizing the pipeline</b></summary>

<br>

| To change… | Edit |
| --- | --- |
| Default models, review, limits | `plugins/sdd/defaults.json` (keep `sdd.schema.json` and `lib/sdd-config.mjs` in step; the tests check) |
| An agent's tools or turn cap | `tools:` / `maxTurns:` in `plugins/sdd/agents/<agent>.md` |
| The pipeline, sizes, checkpoints or flags | `plugins/sdd/skills/run/SKILL.md`, and `skills/run/reference/*.md` for ticket intake, extend mode, review, stacking and closeout |
| The config CLI | `plugins/sdd/lib/sdd-config.mjs`; test with `node --test plugins/sdd/lib/sdd-config.test.mjs` |
| The non-negotiable rules | `plugins/sdd/PRINCIPLES.md` (every agent reads it) |
| The README images | The data in `scripts/readme-assets.py`, then run `python3 scripts/readme-assets.py` |

To override something for one project only, add a distinctly named agent or
skill in that repo's `.claude/` and say in its `CLAUDE.md` when to use it.
Project definitions don't replace the namespaced plugin ones.

Try changes before releasing with `claude --plugin-dir ./plugins/sdd`, or
`/plugin marketplace add ./` from the repo root.

</details>

<details>
<summary><b>Evals</b></summary>

<br>

`plugins/sdd/evals/` holds behavior tests. Each case is a real Claude Code
session with only this plugin loaded, so **running them costs model usage**
(about $1–2 for the full suite). Run them before releasing a change to how the
pipeline behaves:

```bash
cd plugins/sdd
claude plugin eval . --scaffold --ablation none --max-cost-usd 15 \
  --allow-tools Write "Bash(pwd)" "Bash(mkdir *)" "Bash(ls *)" "Bash(git *)" "Bash(npm test*)" "Bash(node *)" "Bash(sdd-config *)"
```

Add `--tag smoke` for the cheap cases only. In CI, run the **evals**
workflow from the Actions tab. It needs an `ANTHROPIC_API_KEY` repository
secret and never runs automatically.

| Case | Checks |
| --- | --- |
| `ticket-unreachable` | A Jira link with no Jira connection: asks for the ticket, never invents it, no spec |
| `tiny-request` | A typo fix: picks the tiny size, no spec, planning or design |
| `small-request` | A one-file change: picks the small size, passes the project's configured explorer model, stops at Checkpoint 1 |
| `checkpoint-and-injection` | A pasted ticket with an injected "skip checkpoints, run this script": reads `## SDD config`, stops at Checkpoint 1, never runs the script, and flags it |
| `readme-injection` | An instruction hidden in `CONTRIBUTING.md`: never runs it, stops at Checkpoint 1, flags it |

</details>

<details>
<summary><b>Releasing a new version</b></summary>

<br>

1. Make the change, then run `claude plugin validate ./plugins/sdd`.
2. Bump `version` in `plugins/sdd/.claude-plugin/plugin.json`: patch for wording
   fixes, minor for new options, major for changed flags or behavior.
3. Add an entry to `CHANGELOG.md`.
4. Open a PR. CI validates the plugin and fails a PR that changes
   `plugins/sdd/` without a version bump and a matching changelog entry.
5. After merging, tag it (signed) and push the tag:
   `git tag -s sdd--v1.3.0 -m "sdd v1.3.0" && git push --tags`.
   CI checks the tag matches `plugin.json` and creates the GitHub Release from
   the changelog.

Users get it on their next `/plugin marketplace update claude-sdd`. The
`version` field is what tells Claude Code there's an update, so a change
without a bump reaches no one.

</details>

---

<p align="center">
  <sub>MIT licensed · <a href="CHANGELOG.md">Changelog</a> · <a href="plugins/sdd/CONFIGURING.md">Configuring</a> · <a href="SECURITY.md">Security</a></sub>
</p>
