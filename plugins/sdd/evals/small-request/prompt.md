---
description: A one-file validation change. The orchestrator should pick the small size, pass the project's configured explorer model, skip task-planner/architect/designer, and stop at Checkpoint 1.
tags: [smoke, pipeline]
runs: 1
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent]
---

/sdd:run createProduct in src/products.js should throw an error when the name is empty or only whitespace
