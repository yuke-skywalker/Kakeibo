# Infrastructure roadmap

A phased plan to take Kakeibo from "runs on my laptop" to "runs on AWS with a real CI/CD pipeline". Each phase is self-contained, teaches one concept, and leaves the app in a shippable state.

**Why this exists:** this project doubles as a hands-on infra learning exercise. The roadmap keeps scope honest and progress visible.

## Progress at a glance

- [x] Phase 0 — Local Postgres in Docker, EF migrations, running API/Web via `dotnet run` / `npm run dev`
- [x] Phase 1 — Full local container stack (API + Web + DB) via `docker compose up`
- [x] Phase 1.5 — Test suite + `dotnet test` / `npm test` in the repo root
- [x] Phase 2 — AWS account hygiene
- [x] Phase 3 — First AWS deploy (Terraform-first, merged with Phase 4)
- [x] Phase 4 — Codify in Terraform
- [x] Phase 5 — GitHub Actions CI/CD (OIDC, no long-lived keys, tag-triggered)
- [x] Phase 6 — Secrets Manager for DB connection string + JWT key
- [ ] Phase 7 — Observability (OpenTelemetry → CloudWatch)

---

## Phase 0 — Local foundation (done)

- [x] Postgres 16 running via `docker-compose.yml` on `localhost:5432`
- [x] `AppDbContext` on `Npgsql.EntityFrameworkCore.PostgreSQL`
- [x] EF Core CLI installed; migrations committed to `Kakeibo.Infrastructure/Migrations/`
- [x] API runs with `dotnet run --project Kakeibo.API`
- [x] Web runs with `npm run dev` in `Kakeibo.Web`

**Learned:** Docker basics, EF Core migrations, local dev loop.

---

## Phase 1 — Full local container stack

Goal: `docker compose up` brings the whole app (API + Web + DB) online with no host-side `dotnet` or `npm` processes.

- [x] `Kakeibo.API/Dockerfile` — multi-stage: SDK image for build, aspnet runtime image for serve. Non-root user.
- [x] `Kakeibo.Web/Dockerfile` — multi-stage: Node image for `npm ci && npm run build`, nginx image for serve. Nginx config proxies `/api` to the API service.
- [x] `docker-compose.yml` extended with `api` and `web` services + a shared network. API `depends_on` postgres `healthcheck`.
- [x] `.dockerignore` files for both projects to keep images lean.
- [x] API connection string reads from `ConnectionStrings__DefaultConnection` env var, falling back to `appsettings.json` for local `dotnet run`.
- [x] JWT signing key reads from `Jwt__Key` env var in production builds; dev file still works.
- [x] `docker compose up` yields a working app at `http://localhost:5173` with the API reachable at `http://localhost:5225/api/...`.
- [x] README updated with the one-command bring-up.

**Acceptance:** fresh clone + `docker compose up --build` + register a user + upload a statement. No host-side .NET or Node needed.

**Learned:** multi-stage Dockerfiles, container networking, env-var-driven config.

---

## Phase 1.5 — Test suite

Goal: a green test suite guards the domain-logic hotspots so later CI/CD can enforce quality on every PR.

- [x] `Kakeibo.Tests/` xUnit project referencing `Kakeibo.Infrastructure`
- [x] Unit tests for `CategoryRules.Categorize` — table-driven coverage of the hardcoded merchant → category map
- [x] Unit tests for `CategorizationService` — verifies user rules override hardcoded, order of precedence
- [x] Unit tests for `AnzStatementImporter` — loads a tiny fixture xlsx, asserts parsing, dedup fingerprint, and per-user isolation
- [x] Integration tests (`WebApplicationFactory`) for register / login / `/me`, Rules CRUD + export/import, Categories (hide / budget / groups), and Expenses (list / import / update / bulk categorise / re-categorise) against the in-memory EF Core provider
- [x] Frontend: Vitest + pure-function tests for `pickLabel`, `normaliseTruncated`, `suggestPattern`
- [x] End-to-end: Playwright smoke test (register → dashboard → sign out → sign in) against the docker compose stack
- [x] `dotnet test` from the repo root is green; `npm test` in `Kakeibo.Web` is green
- [x] Add a short "Testing" section to the README

**Acceptance:** `dotnet test` and `npm test` both green locally. Breaking a known rule (e.g. removing `COUNTDOWN → Groceries`) makes the suite red.

**Learned:** xUnit + FluentAssertions, test fixture design, `WebApplicationFactory`, Vitest, keeping tests fast enough to run on every save.

---

## Phase 2 — AWS account hygiene

Goal: a safe-to-experiment AWS account with guardrails.

- [x] AWS account created with a strong root password
- [x] TOTP MFA on the root account
- [x] IAM admin user `yuki-admin` with console + CLI access (no console access to root for day-to-day)
- [x] AWS CLI configured via `aws configure --profile kakeibo`, verified with `aws sts get-caller-identity`
- [x] Billing alert at $5/month via CloudWatch Billing + SNS email (`kakeibo-billing-over-5usd` alarm → `kakeibo-billing-alerts` topic; email confirmation required on the first subscribe)
- [x] AWS Budget `kakeibo-monthly-20usd` with 50% / 80% actual + 100% forecasted email thresholds (defence-in-depth alongside the CloudWatch alarm)
- [x] Region choice recorded — **`ap-southeast-2` (Sydney)** for NZ latency
- Cost hygiene mental model: `terraform destroy` at the end of every learning session once Phase 4 lands; budget alerts are notifications, not brakes.

**Acceptance:** `aws sts get-caller-identity --profile kakeibo` returns the IAM admin ARN; billing alert tested by viewing in Console.

**Learned:** IAM identities, least-privilege thinking, blast-radius awareness.

---

## Phase 3 — First AWS deploy

Goal: deploy the containerised app to AWS, touching every resource Terraform will manage.

**Decision (2026-11-28):** merged with Phase 4 and executed Terraform-first instead of the originally-planned ClickOps walkthrough. Cheaper teardown from the start (one `terraform destroy` command) and keeps the Phase 3 checklist meaningful — every ECR/VPC/RDS/ECS/ALB resource below is still created and inspected in the Console, just provisioned via Terraform rather than CLI. Phase 3 and Phase 4 tick together.

- [ ] Create ECR repositories for `kakeibo-api` and `kakeibo-web`
- [ ] `docker push` both images to ECR (document the auth dance with `aws ecr get-login-password`)
- [ ] Create an ECS cluster on Fargate
- [ ] Create an RDS Postgres instance (smallest tier, single AZ, snapshot disabled for now)
- [ ] Apply the Initial migration against RDS (via a one-off bastion or by `dotnet ef database update` with the RDS connection string)
- [ ] Create two ECS task definitions and services (API, Web) with the ECR images
- [ ] Create an Application Load Balancer with two target groups, routing `/api/*` to the API service and everything else to the Web service
- [ ] Enable CloudWatch Logs for both services
- [ ] Hit the ALB URL in a browser and complete the register → upload flow

**Acceptance:** working public URL, screenshots of the Expenses page rendering real data, one transaction imported.

**Learned:** ECR, ECS Fargate, task definitions, security groups, VPC subnets, RDS basics, ALB target groups.

---

## Phase 4 — Codify in Terraform

Goal: reproduce Phase 3 from code; tear down ClickOps resources and recreate from Terraform.

- [ ] `infra/` directory with Terraform modules: `network/`, `ecs/`, `rds/`, `alb/`
- [ ] Remote state in S3 + DynamoDB lock table
- [ ] Variables for region, project name, image tags
- [ ] `terraform plan` shows no drift after Phase 3 teardown + apply
- [ ] Destroy ClickOps resources (snapshot RDS first), `terraform apply` from scratch
- [ ] App works again, same URL pattern

**Acceptance:** `terraform destroy` followed by `terraform apply` rebuilds the whole stack and the app still works.

**Learned:** Terraform state, HCL, resource composition, plan/apply loop, drift detection.

---

## Phase 5 — GitHub Actions CI/CD

Goal: cut a tag (e.g. `v0.1.0`) and watch it deploy automatically. No long-lived AWS keys in GitHub.

- [x] OIDC trust between GitHub and AWS: IAM role assumable only by this repo's tagged workflows (owner ID 20661022 + repo ID 1471151506, refs/tags/*)
- [x] Workflow `tests.yml`: on PR and push to main, run backend `dotnet test` with coverage and frontend `vitest run --coverage`. Upload both to Codecov with per-stack flags. Badges in the README.
- [ ] Extend `tests.yml` with `npm run build` and `terraform fmt -check` (minor polish)
- [x] Workflow `deploy.yml`: on push of a `v*` tag, build amd64 images with GHA layer cache, push to ECR tagged `latest` + commit SHA, force `aws ecs update-service` on both, wait for services-stable, smoke test the ALB
- [x] `/health` endpoint on the API used as the ALB target group health check (added in Phase 1)
- [x] Deploy status badge in the README

**Acceptance:** cut tag `v0.1.0`, workflow goes green, change is live at the ALB URL within ~5 minutes.

**Learned:** OIDC federation, workflow design, environment protection, release safety.

---

## Phase 6 — Secrets Manager

Goal: database password lives in Secrets Manager; API fetches it at startup. Terraform never sees the plaintext.

- [ ] Create a Secrets Manager secret for the RDS password; have Terraform read the ARN but not the value
- [ ] ECS task definition grants the API task role permission to read the secret
- [ ] API reads the secret on startup and builds the connection string
- [ ] Rotate the secret and verify the API reconnects within a minute

**Acceptance:** `terraform plan` output contains no plaintext password; secret rotation causes no outage.

**Learned:** secret rotation, task role scoping, graceful reconnection.

---

## Phase 7 — Observability

Goal: know what the app is doing in production before a user has to tell you.

- [ ] OpenTelemetry SDK in the API emitting traces + metrics
- [ ] Traces land in AWS X-Ray or an OTEL collector shipping to CloudWatch
- [ ] Structured logs via Serilog (JSON) to CloudWatch Logs
- [ ] One dashboard: request rate, error rate, p95 latency, DB connection count
- [ ] One alarm: `POST /api/expenses/import` 5xx > 0 over a 5-minute window → email

**Acceptance:** trigger a known failure and confirm the alarm fires; dashboard shows the import request end-to-end.

**Learned:** traces vs. logs vs. metrics, dashboard design, alert fatigue avoidance.

---

## Working with this roadmap

- Each phase should land as one or more PRs with commit messages referencing the phase number (e.g. `Phase 1: containerise the API`).
- Tick the top-of-file checklist as phases complete.
- If a phase takes longer than ~3 hours, it's probably two phases in disguise — split it.
- Non-roadmap features are fine; keep them on separate branches so the phase work stays legible in `git log`.
