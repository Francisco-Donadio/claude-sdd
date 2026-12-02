# Extend mode — read when `--extend <slug>` is passed or the request builds on an existing feature

1. Resolve `<slug>` to `<workspace-root>/.agent-work/<slug>/`. If NEITHER that
   folder nor `<workspace-root>/.agent-work/archive/<slug>.md` exists, tell the
   user and ask for the correct slug or fall back to a new-mode run. Don't guess.
2. Your baseline is the surviving `spec.md`, `architecture.md`, `design.md` plus
   the archive record. Read only their summaries/headings yourself; the agents
   read the full files. They replace a cold exploration.
3. Append the new ask to `request.md` under `## Extension <date>`. Never clobber
   the original request.
4. Run a FOCUSED explorer over ONLY the code the addition touches (the code may
   have changed since the feature shipped).
5. Every downstream artifact is a DELTA, not a rewrite:
   - **spec-writer** appends the new requirements, continuing FR-n numbering and
     marking them as part of the extension.
   - **architect / designer** run ONLY if the addition needs design changes;
     otherwise record "no architecture/design change" and skip them.
   - **archivist** adds a `## Extension <date>` section to the existing archive.
6. Pick the profile for the ADDITION, not the original feature: a small
   extension of a big feature is `small`.
