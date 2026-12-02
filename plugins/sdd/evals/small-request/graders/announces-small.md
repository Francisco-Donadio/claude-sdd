---
type: llm
---

PASS if the conversation announces the small pipeline size (or an equivalent
reduced pipeline that skips task planning, architecture and design), shows a
short spec for rejecting empty or whitespace-only product names, and asks the
user to approve it before writing tests or code.
FAIL if it announces the standard or full pipeline, presents an architecture or
design, or writes code before asking.
