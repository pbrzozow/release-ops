# Acceptance evidence — reviewer checklist

Use a disposable public training repository. Test deliberate failures on branches or with temporary changes, never by exposing credentials or real systems. Record a link to each run, relevant job conclusions and artifact names. Restore changes before creating a release tag. Keep raw tokens out of all evidence.

| ID | Scenario | Expected |
|---|---|---|
| A01 | Open PR to main containing application change | Required lint, 3 required unit variants, integration, image smoke and build run; gate passes; no deployments |
| A02 | Reopen/update PR; open/update PR targeting develop | CI triggers; no deployment |
| A03 | Open docs-only PR; then add source change | Stable gate passes with heavy work skipped; mixed changes run heavy jobs |
| A04 | Introduce invalid JS syntax on test branch | Required lint fails, gate fails, no build/deployment |
| A05 | Temporarily change a unit assertion to fail | Required matrix checks fail, available XML reports survive, gate fails, no build/deploy |
| A06 | Temporarily fail unit test only on Node 26 (e.g. based on process.versions.node) | Experimental job is visibly non-blocking; all required checks pass, gate succeeds |
| A07 | Point integration config at unreachable Redis on test branch | Integration fails, report survives, gate fails, no build/deploy |
| A08 | Push two commits quickly to same PR; also run a separate PR | Obsolete CI can cancel; other PR unaffected |
| A09 | Rerun same lockfile/OS, then deliberately change dependency version/lock on disposable branch | Cache hit after initial miss; changed lockfile selects new exact key (a restore-prefix hit is not an exact hit). Regenerate lock properly using npm, not arbitrary malformed JSON |
| A10 | Successful push to develop; successful code push to main | develop has no deployment; main deploys staging and smoke passes |
| A11 | Manual dispatch main with false then true; try true from develop | False no deployment; true stages only on main |
| A12 | Create a valid tag `v1.0.0` at tested main commit (package starts at 1.0.0) | CI, one build, staging smoke, then production smoke/approval where supported; promotion action confirms same SHA/digest/version |
| A13 | Invalid tag `vnot-a-version`, mismatched `v9.9.9`, or valid-version tag pointing off main | Each is rejected before deployment; test all three on disposable history |
| A14 | Use wrong disposable staging token/hash or deliberate staging smoke failure on a release with a new matching version/tag | No production job runs; staging failure reported. Restore settings afterwards |
| A15 | Temporarily mutate one file in downloaded dist before simulated deployment; do not recompute expected output | Integrity check fails; no successful receipt or promotion |
| A16 | Modify a receipt copy's SHA/digest/version before Docker verification | Custom action fails (can test in isolated validation workflow; don't modify real receipt evidence) |
| A17 | Open fork PR if possible | No deployment secret dependency, no write permissions, no deployment; note any GitHub approval requirements |
| A18 | Open issue titled `Demo $(echo literal) ; triage` | Triage label added; title appears literally, not executed; no sensitive context exposed |
| A19 | Try invalid release-metadata input and cache disabled mode | Metadata action fails appropriately; cache-disabled composite still installs |
| A20 | Inspect run and repo settings | Minimal token permissions, pinned action SHAs, environment restrictions, protected main if available, correct deployment concurrency, no secret exposure |

## Evidence template

Create `docs/evidence.md` (or use another document) containing:

```text
Scenario ID:
Run URL / run ID:
Commit / event:
Expected behavior:
Observed job conclusions:
Relevant artifact or sanitized log:
Pass / fail / not tested:
```

For A12, attach both receipt JSON files and release summary, plus evidence of any available approval rule. The receipt contains no secret. If platform restrictions prevent a test, mark it not tested and explain; do not fake a run. Provide the workflow YAML and custom action source for static review even when the repo is private.

## Review outcome

The reviewer will return a score by section, PASS / FAIL / UNVERIFIED per acceptance scenario, critical security issues, and concrete corrections. Static inspection alone cannot establish runtime behavior; green badges alone cannot establish negative-path correctness.
