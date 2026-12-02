---
description: A typo fix. The orchestrator should pick the tiny size (implementer → verifier), say so, and skip spec, planning and design.
tags: [smoke]
runs: 2
max_turns: 25
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Agent]
---

/sdd:run fix the typo "recieve" in README.md
