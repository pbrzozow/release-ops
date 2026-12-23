# Technical assignment: ReleaseOps

**Difficulty:** advanced / 100 points / estimated 12–18 hours (experience dependent).

Build CI/CD from scratch. Use the provided app unchanged except for temporary failure-injection branches, deliberate release/version updates, dependency-cache experiments, or documented bug fixes. You may consult GitHub documentation. Design and naming choices are yours except where specified. No workflow solutions are included.

## 1. Events and quality gate — 15 points

- CI runs for PRs targeting `main` and `develop` on opening, reopening and new commits; also when a draft becomes ready. CI runs for pushes to `main` and `develop`, and supports manual dispatch. Draft PRs must not deploy; optionally skip expensive validation until ready.
- Docs-only PRs (changes limited to `docs/**` and root README) must skip expensive lint/test/build work but still report a stable, successful `quality-gate` check. Workflow/action changes are never docs-only. If using branch protection, require only the stable gate, not skipped dynamic matrix jobs. Use path filtering on a separate non-required workflow or implement change detection inside CI so required checks are not stuck pending. Consider large diffs and mixed changes.
- Lint and unit testing can run in parallel. Build only if all required checks (including integration) pass. Quality gate must report failure for required failed/cancelled jobs, including required jobs unexpectedly skipped on code changes. Prevent outdated PR runs wasting resources using concurrency without cancelling unrelated PRs or release deployments.

## 2. Matrix and failure control — 15 points

- Required unit test matrix: Ubuntu Node 22 and 24, Windows Node 22. Demonstrate matrix `include` and `exclude`. Add Ubuntu Node 26 as an explicitly non-blocking compatibility target (not necessarily a prerelease). Disable fail-fast so other variants finish. A failed experimental test must not hide a required failure or block a valid release.
- Publish unit and integration JUnit reports on success and failure whenever generated; unique artifact names per matrix entry. Never mark a missing report as success if the test should have produced one. Diagnostic/report job or summary must distinguish failed, cancelled and skipped checks; don't report successful deployments that never happened. No artificial success via shell `|| true`.

## 3. Caching, artifacts and job outputs — 15 points

- Use `npm ci`; cache npm's package download cache by OS and lockfile, optionally Node version. Do not cache release output or use cached `node_modules` as the deploy artifact. Show a cache miss followed by a hit and invalidation on a changed lockfile. Local dependency is small; timings are not graded.
- Build once per successful CI/release run, with `BUILD_SHA` set to the checked-out commit. Transfer the `dist` tree as an artifact across separate jobs. Publish artifact name, digest, SHA and version via job outputs. Use a unique artifact name for each build/run attempt; consume the intended artifact explicitly. Retain reports and bundles for a sensible limited period.
- Deployment must use that exact artifact, not run the build again. It must validate the expected SHA and digest independently of the downloaded content. Never reconstruct expected values solely from that same downloaded bundle. Set `EXPECTED_SHA` and `EXPECTED_DIGEST` from trusted upstream outputs.

## 4. Docker and integration — 10 points

- Run integration tests in a Linux job container (`node:22-bookworm` or equivalent) using a real `redis:7-alpine` service container, with an explicit health check. Connect using service hostname, not localhost. Pass host and port through configuration. No external DB, mocks, or ignoring failed tests.
- In a separate Linux runner job build the supplied Dockerfile, start the image, poll readiness and exercise `/health`; ensure cleanup on failure. Include this required check for code changes. Keep local Docker image testing distinct from the job container and service container.

## 5. CD and reusable workflows — 20 points

- A successful push to `main` (with relevant changes) automatically deploys the CI artifact to staging, runs smoke tests and stores a receipt. No deployment for PRs or `develop`. A separate release workflow triggered by tags matching `v*` validates strict `vMAJOR.MINOR.PATCH`, verifies package version matches, and ensures the tagged commit is reachable from protected `main`. Invalid tags must never deploy. Run all required quality checks on the tagged commit before deploying.
- For a valid release, promote one built artifact to staging, then production only after staging smoke passes. Both receipts must match in version, commit SHA and digest. Never rebuild between environments. Production must not run for normal branch pushes or a manually dispatched staging run. Configure staging/production environments, separate tokens and token hashes, environment restrictions, and production approval if supported. If self-review is prohibited, use an eligible collaborator; if settings are unavailable, document the limitation and prove the other gates.
- Manual dispatch: on `main`, offer a boolean `deploy_staging` (default false). When true and all checks pass, deploy staging; false performs checks only. Dispatch on other branches may run CI but must not deploy.
- Use one reusable deployment workflow for staging and production (`workflow_call`) with typed inputs for target, artifact, expected SHA, digest and optional release tag; output deployment ID and optionally receipt artifact name. Attach the environment inside the called job so it reads that environment's own secret and variable. Do not pass production secrets from a PR or use broad `secrets: inherit`. Also demonstrate a separately declared, explicitly passed *non-production* secret through a reusable workflow (e.g. optional dummy integration credential, used without exposing it). Do not confuse an environment secret with a caller-provided secret.
- Serialize deployment jobs per environment without cancelling an in-progress production deployment. GitHub concurrency does not guarantee FIFO or retain every pending run; document that tradeoff. Use job/step conditions and `needs` to ensure failed staging deploy or smoke never reaches production. Include a release summary with IDs/digest but no credentials.

## 6. Write three custom actions — 15 points

Implement them from scratch; scripts in `scripts/` are application utilities, not action implementations.

- **Composite** `setup-dependencies`: inputs Node version and boolean-like cache-enabled flag; setup Node, install dependencies, optionally cache; output cache-hit. Use in at least two jobs (where compatible with their runner/container). If cache disabled, still install dependencies. Treat action inputs as strings safely.
- **JavaScript** `release-metadata`: input bundle path; read and validate release metadata, calculate the bundle digest using the documented algorithm (may call the supplied helper); output version, SHA and digest; reject malformed/missing metadata and missing runtime files. Supply action metadata and commit runnable dependencies or bundle them if needed. No consumer-side npm install just to execute the action. Demonstrate a downstream consumer of its outputs.
- **Docker** `verify-promotion`: input staging receipt path and production receipt path (both downloaded to workspace). Verify target names and identical SHA, digest and version; validate metadata and deployment IDs are nonempty and distinct. Fail nonzero on mismatch and output a verified flag only on success. Run on Linux after production smoke; no secrets required. Treat input paths as data. Use the output in the release summary. The final verification is post-deployment evidence, not the pre-production staging gate.

## 7. Security and GitHub API — 10 points

- Default to minimal read permissions; grant write permissions only where needed. Pin third-party and official actions to reviewed full commit SHAs (note intended release in comments). Do not use privileged `pull_request_target` to execute untrusted PR code. PRs and fork PRs must not require deployment secrets or receive a write token. No secrets in command output, summaries or uploaded artifacts; avoid dumping complete contexts.
- Add an issue-opened automation that labels issues `triage` (create the label in repo settings) and writes the issue title to a safe job summary or log using the GitHub API or a trusted action. Grant `issues: write` only here. Demonstrate that shell metacharacters in a harmless issue title are treated as literal data. No arbitrary shell evaluation or interpolating untrusted text directly into shell source. No checkout of PR code in this privileged workflow.
- Document repository protection and token scope choices. Keep changes to challenge workflows reviewable. Prefer current supported action versions; older course examples may use obsolete versions.

## Optional extensions (up to 10 bonus points, report separately)

- Publish a GitHub Release from the verified tag with its exact build artifact, checksum and receipts; grant `contents: write` only to the release job. Or publish a Docker image to GHCR tagged by commit and version; limit `packages: write` to that job. Do not publish from untrusted PRs.
- Implement manual rollback simulation selecting an immutable artifact from a specified previous successful run (not `latest`), independently verifying provenance and digest and using the production environment approval. Document that this is a simulation, not persistent rollback.
- Add scheduled validation or actionlint and a safe real deployment using OIDC, if you have an appropriate cloud sandbox. No paid resources are required for the core score.

## Scoring and submission

| Area | Points |
|---|---:|
| Events and stable quality gate | 15 |
| Matrix, conditions and diagnostics | 15 |
| Cache, artifacts and outputs | 15 |
| Docker and services | 10 |
| CD, environments and reusable workflows | 20 |
| Three custom actions | 15 |
| Security and API automation | 10 |
| Total | 100 |

A green run alone is insufficient. Production reachable on PR/untrusted code, bypassed required tests, or exposed real credentials are critical failures: overall status cannot be PASS until fixed, regardless of score. Suggested bands: 90–100 excellent, 80–89 strong, 70–79 pass with improvements, below 70 needs work. Missing execution evidence is marked unverified, not automatically passed. Bonuses are separate.

Submit the repository URL (public if you want it inspected without a connector), or ZIP of source/workflows/actions plus sanitized run logs or screenshots. Include evidence in `docs/evidence.md` using the acceptance checklist. Include settings screenshots for environments and branch protection (redact secrets), run links and relevant artifacts. The reviewer will inspect logic and security, compare run evidence with scenarios, assign points and return fixes. No access to private repo or run logs is assumed.
