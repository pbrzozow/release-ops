# ReleaseOps — GitHub Actions capstone

You are the DevOps engineer. The application is provided. Your assignment is in [CHALLENGE.md](CHALLENGE.md), and the test/evidence checklist is in [ACCEPTANCE.md](ACCEPTANCE.md). No workflow YAML or custom action implementations are included.

ReleaseOps is a small Node.js HTTP API for operational tasks. It can store tasks in memory or in Redis; it ships as a self-contained release directory and as a container image. The main challenge is CI/CD, not app development.

## Setup

Requires Node.js 22+ and npm. Docker with Compose is needed for local real-Redis testing; GitHub-hosted Linux runners can use a Redis service instead. A personal public training repository is recommended (no real data or credentials). GitHub Actions quotas and available protection rules depend on your account and repository settings.

```sh
npm ci
npm run lint
npm run test:unit
npm run build
npm start
```

Open http://localhost:8080/health. Example requests (in another terminal):

```sh
curl http://localhost:8080/health
curl -X POST http://localhost:8080/tasks -H 'Content-Type: application/json' -d '{"title":"Ship release","priority":"high"}'
```

Use the returned ID for `GET /tasks/ID` and `DELETE /tasks/ID`. Set `PORT` to change the listening port. Set `STORE=redis` and optionally `REDIS_HOST`, `REDIS_PORT` to use Redis; otherwise memory storage is used.

## Integration tests

```sh
docker compose up -d --wait
npm run test:integration
docker compose down
```

Integration tests always require an actual Redis-compatible server and intentionally fail if it is unavailable. `REDIS_HOST` defaults to `127.0.0.1`; `REDIS_PORT` defaults to `6379`. No external Redis or paid account is required. Unit and integration reports are written to `reports/unit.xml` and `reports/integration.xml` respectively, including assertion failures.

## Application image

```sh
docker build -t releaseops:local .
docker run --rm -p 8080:8080 releaseops:local
```

Stop any other process on port 8080 first. The image defaults to memory storage. Do not expose the training API publicly; it has no authentication.

## Build and deployment contract

| Command | Contract |
|---|---|
| `npm run lint` | Checks JavaScript syntax and final newlines. A deliberately small dependency-free linter. |
| `npm run test:unit` | Runs unit and HTTP tests, writes JUnit XML. |
| `npm run test:integration` | Runs cross-instance persistence test against Redis; writes JUnit XML. |
| `npm run build` | Creates `dist/` containing source, runtime dependency and `release.json`. Set `BUILD_SHA` to the 40-character lowercase commit SHA. A local build defaults to all zeroes; never use that default in CI. |
| `node scripts/digest.mjs dist` | Prints a deterministic SHA-256 digest over the bundle's relative file paths and contents. |
| `node scripts/deploy.mjs staging dist` | Validates credentials, SHA and digest; writes `deployments/staging.json`. |
| `node scripts/deploy.mjs production dist` | Same validation, plus matching `RELEASE_TAG`; writes `deployments/production.json`. |
| `node scripts/smoke.mjs staging dist` | Verifies the receipt, runs the actual bundled application and exercises HTTP endpoints. Replace staging with production when appropriate. |

Deployment requires `DEPLOY_TOKEN`, `DEPLOY_TOKEN_SHA256` (lowercase SHA-256 of token), `EXPECTED_SHA`, `EXPECTED_DIGEST`; production additionally requires `RELEASE_TAG` in the form `v1.0.0` matching `dist/release.json`. Never commit tokens. Use a distinct random token of at least 16 characters for each environment and store it as a GitHub environment secret. Store its hash as a GitHub environment variable of the same name specified above. A local disposable token can be generated with `node -p "require('node:crypto').randomBytes(24).toString('hex')"`; compute its SHA-256 locally using your preferred tool, without logging the secret in CI. These credentials protect only the simulator, not a real cloud account.

The simulator is runner-local: no live service, persistent deployment, cloud account or actual rollback is implied. Preserve its receipts as artifacts; both staging and production should consume the identical built directory in a release run. The artifact includes a non-hidden `node_modules/@releaseops/policy` directory: do not accidentally exclude it when uploading or downloading. The small local tarball dependency keeps the exercise reproducible offline. Caching here demonstrates keying/invalidation mechanics, not substantial performance gains. The vendored source and tarball are included; do not modify just the source and expect npm to install it without repacking.

## Repository setup

Extract the ZIP, enter the `releaseops` directory, create a new empty GitHub repository, then:

```sh
git init -b main
git add .
git commit -m "Initial ReleaseOps application"
git remote add origin https://github.com/YOUR_USERNAME/releaseops.git
git push -u origin main
```

Configure environments `staging` and `production`, and write workflows under `.github/workflows/` and local actions under `.github/actions/`. Do not add any real secrets to your submitted evidence. Use the main branch and release tag only after you have working CI.
