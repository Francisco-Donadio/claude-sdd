# Review & security — read before the review stage

## Local code review tier
Resolve in this order; the first that applies wins:
1. `--review <tier>` in the request.
2. `review.local` from the resolved config, if it is not `auto`.
   `disabled` containing `reviewer` means `none` unless step 1 asked for a tier.
3. `auto`:
   - **`deep`** if the change touches sensitive areas (auth/authorization,
     secrets/config, money/payroll, PII, external integrations, or any
     `Sensitive paths`) OR the diff is large (>~400 changed lines or >~8 files);
   - **`none`** for a no-tests, no-logic change (config/copy/styling/docs/type-only/rename);
   - otherwise **`light`**.

| Tier | What runs |
|---|---|
| `none` | Nothing. Record "local review: none (<reason>)" — e.g. "PR review covers it". |
| `light` | One `reviewer` agent → `review.md`. |
| `standard` | The built-in `/code-review` **skill** on the working-tree diff at **medium** effort. |
| `deep` | `/code-review` at **high** effort (**max** only if the user asked for it). |

`/code-review` here is the skill that reviews the working-tree diff, not a
PR-based command. In stacked mode the tier is judged per slice diff.

## Security review
Resolve in this order:
1. `--security` → run it. `--no-security` → skip it.
2. `review.security`:
   - `always` → run `/security-review`.
   - `sensitive-only` → run it only if the change touches sensitive areas or
     `Sensitive paths` (same list as above).
   - `never` → skip it, even for sensitive changes; say so in the status line
     ("security review skipped by config — rely on PR review").

## Fix loop
Relay blocking findings (review + security) to the **implementer** in one
message. Re-review only if the fixes were substantial, and at most
`limits.reviewFixRounds` times. Remaining non-blocking findings go to the
archive's follow-ups.
