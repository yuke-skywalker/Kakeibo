# Kakeibo

[![tests](https://github.com/yuke-skywalker/Kakeibo/actions/workflows/tests.yml/badge.svg)](https://github.com/yuke-skywalker/Kakeibo/actions/workflows/tests.yml)
[![deploy](https://github.com/yuke-skywalker/Kakeibo/actions/workflows/deploy.yml/badge.svg)](https://github.com/yuke-skywalker/Kakeibo/actions/workflows/deploy.yml)
[![codecov](https://codecov.io/gh/yuke-skywalker/Kakeibo/branch/main/graph/badge.svg)](https://codecov.io/gh/yuke-skywalker/Kakeibo)

A personal spending tracker built around the Japanese *kakeibo* idea of mindful money management. Upload your bank statements, auto-categorise transactions, teach it your local merchants, and see where your money actually goes.

## What it does

- **Import ANZ (NZ) xlsx statements** — split into structured fields (Type, Details, Particulars, Code, Reference) and deduplicated on re-upload so you can drop the same file in twice without creating duplicates.
- **Auto-categorise** — a built-in rule set for common NZ merchants (Countdown, Z Energy, Netflix, Les Mills, Mitre 10, ...) covers the obvious. A **Reconcile** page groups the rest by suggested merchant so you teach the system with a couple of clicks per bucket.
- **Per-user rules** — your saved patterns override the built-in ones and persist across imports. Exportable as JSON for sharing or backup.
- **Categories page** — every category you've touched, with per-category toggles for *hide from reports* (useful for inter-account transfers and one-off movements) and a *monthly budget* field.
- **Dashboard** — current-month pie chart, stacked bar chart of spending-by-category-by-month, and budget progress bars.
- **One-off edits** — change a single transaction's category without creating a rule, add a note, or exclude it from reports.

## Tech

- **API**: ASP.NET Core 10, Entity Framework Core, Postgres (via `Npgsql.EntityFrameworkCore.PostgreSQL`).
- **Auth**: ASP.NET Core Identity with JWT bearer tokens.
- **Web**: Vite + React 19 + TypeScript + MUI 7 (`@mui/material`, `@mui/x-charts`, `material-react-table`).
- **Statement parsing**: `ClosedXML` for xlsx.
- **Local DB**: Postgres 16 via `docker-compose.yml` (or use an existing Postgres if you'd rather).

## Running locally

Only Docker (OrbStack / Docker Desktop / any OCI-compatible runtime) is required:

```bash
docker compose up --build -d
```

Open http://localhost:5173, register a user, upload an ANZ xlsx transaction export, and the pipeline takes it from there. The API applies EF migrations on startup, so nothing else to run.

### Developer mode (hot reload)

If you'd rather iterate on the API or Web without rebuilding images each time:

```bash
# 1. Start Postgres on its own
docker compose up -d postgres

# 2. API on http://localhost:5225
dotnet run --project Kakeibo.API

# 3. Web on http://localhost:5173
cd Kakeibo.Web && npm install && npm run dev
```

Prerequisites for developer mode: [.NET 10 SDK](https://dotnet.microsoft.com/download), Node 20+, and the EF Core CLI (`dotnet tool install --global dotnet-ef`).

## Testing

Backend (xUnit, FluentAssertions, EF Core InMemory, `WebApplicationFactory`):

```bash
dotnet test Kakeibo.Tests
```

Covers:

- `CategoryRules` (hardcoded merchant map)
- `CategorizationService` (user rules override hardcoded)
- `AnzStatementImporter` (parse, dedup, per-user isolation, header validation)
- API integration tests via `WebApplicationFactory`: auth round-trips,
  rules CRUD + import/export, categories (hide / budget / group assignment),
  expenses (list / import / update / bulk categorise / re-categorise)

Everything runs against an in-memory EF Core provider — no Docker or
Postgres required for `dotnet test`.

Frontend (Vitest):

```bash
cd Kakeibo.Web && npm test
```

Covers the pure-function display helpers: `pickLabel`,
`normaliseTruncated`, `suggestPattern`.

End-to-end (Playwright, Chromium):

```bash
docker compose up -d        # bring the stack up first
cd Kakeibo.Web
npm run test:e2e
```

A single smoke test exercises the real UI: visit `/register`, create a
fresh account, confirm the Dashboard renders with the new user's display
name, sign out via the avatar menu, and sign back in. Runs against the
docker compose stack at `http://localhost:5173` in ~1.5 seconds.

### Coverage

A convenience script runs both suites with coverage and prints a
hand-written-code percentage (migrations excluded):

```bash
./scripts/coverage.sh
```

Current line coverage of hand-written backend code is around 65%. The
Phase 5 CI workflow will publish this to Codecov so the badge and
per-PR diff show up on GitHub.

## Project layout

```
Kakeibo.API/              ASP.NET Core API — controllers, Program.cs, DI
Kakeibo.Infrastructure/   EF Core DbContext, entities, migrations, importer, rules
Kakeibo.Tests/            xUnit test suite (CategoryRules, Categorization, importer)
Kakeibo.Web/              Vite + React frontend (Vitest in src/lib/__tests__/)
docker-compose.yml        Local Postgres + API + Web
docs/                     Infra roadmap and other living docs
```

## Status

Working end-to-end for ANZ (NZ) statements. The categorisation rule list skews NZ-centric but is editable per-user.

### Likely next steps

- Income tracking (either via importing a payroll account or manual monthly figure).
- 50 / 30 / 20 bucket view once income is wired in.
- Receipt scanning via a multimodal model (stretch).
- Infra pipeline: Dockerfiles for API + Web, Terraform on AWS, GitHub Actions CI/CD.
