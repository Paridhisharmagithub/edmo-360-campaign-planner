# EDMO 360 — Campaign Studio

A campaign-planning application for **Connected University**, a fictional institution. Marketing users turn an event brief into channel recommendations, editable campaign assets, validated approvals and a simulated launch.

## Features

- **Event brief:** Capture event type, program, title, date/time, timezone, audience, registration goal and paid budget.
- **Campaign recommendations:** Generate six channel options—Meta, LinkedIn, Google Search, retargeting, organic social and email—with audience, rationale, editable allocation, CPR assumption and estimated registrations.
- **Asset generation:** Create one ad for each selected channel, one landing page and one registration form. Assets can be edited or regenerated.
- **Compliance validation:** Enforce Google Search character limits, block configured admission/outcome promises and require an email-consent checkbox.
- **Approvals and launch:** Require plan approval and approval of every current asset version before a simulated launch.
- **Roles and audit:** Marketing users can operate the planner; Admissions Advisors are denied by both the UI and protected APIs. Important actions are recorded in the audit log.

## Workflow

```text
Sign in
  → Create event brief
  → Generate channel recommendations
  → Select channels and adjust budgets
  → Approve campaign plan
  → Generate ads, landing page and registration form
  → Edit / regenerate and validate assets
  → Approve each current asset version
  → Confirm simulated launch
  → Review launch manifest and audit history
```

## Technology

| Area | Technology |
|---|---|
| Application | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS 3.4 and custom CSS |
| Database | PostgreSQL |
| ORM and migrations | Prisma 6.19.3 |
| Input/output validation | Zod |
| Authentication | Database-backed sessions and bcrypt password hashes |
| Text generation | Template provider and optional Groq provider |
| Tests | Vitest |
| Deployment target | Vercel |

## Architecture

The application is a modular monolith: one Next.js deployment with separate modules for authentication, campaign planning, text generation, policy validation, approvals, launch and audit.

```mermaid
flowchart TD
  U[Marketing user / Admissions Advisor] --> UI[Next.js UI]
  UI --> API[Route Handlers]
  API --> AUTH[Session and role checks]
  AUTH --> SVC[Campaign services]
  SVC --> PLAN[Recommendation and budget logic]
  SVC --> GEN[TextGenerator interface]
  GEN --> TPL[TemplateGenerator]
  GEN --> GROQ[GroqGenerator]
  SVC --> POLICY[Compliance and workflow policies]
  SVC --> DB[(PostgreSQL)]
  POLICY --> DB
  SVC --> AUDIT[Audit records]
  AUDIT --> DB
```

## Text generation

Both providers implement the same `TextGenerator` interface, which exposes `generateRecommendations()` and `generateAssets()`. The provider factory selects the implementation using `GENERATOR_PROVIDER`.

### Template provider — required, works offline

Set:

```env
GENERATOR_PROVIDER="template"
```

`TemplateGenerator` uses local channel definitions, copy templates and deterministic calculations. It makes no LLM/API request and does not require an API key or network access. It generates the six channel recommendations and the required asset drafts.

### Groq provider — optional

Set:

```env
GENERATOR_PROVIDER="groq"
GROQ_API_KEY="your-groq-api-key"
GROQ_MODEL="openai/gpt-oss-20b"
GROQ_BASE_URL="https://api.groq.com/openai/v1"
```

`GroqGenerator` implements the same interface and reads its API key from the server-side environment. It calls Groq's OpenAI-compatible Chat Completions endpoint and validates the returned JSON with Zod.

The two providers intentionally share deterministic campaign calculations:

- The template logic supplies the supported channel set, baseline fit scores, CPR assumptions, budget allocations and registration estimates.
- In Groq mode, the model enriches recommendation audience descriptions and rationales and generates the campaign assets.
- The application—not the model—calculates budgets and forecasts and enforces compliance, approvals and launch rules.

The provider is explicit. If `GENERATOR_PROVIDER=groq` is selected without a valid key or the Groq request fails, the operation returns an error; it does not silently switch to templates. Set `GENERATOR_PROVIDER=template` to use the offline implementation.

The template provider is covered by the automated test suite. The Groq adapter is implemented in the repository, but a live Groq API request requires a user-supplied key and is not part of the deterministic test run.

## Data model

The Prisma schema contains nine models:

| Model | Purpose |
|---|---|
| `User` | User identity, password hash and role |
| `Session` | Hashed session token and expiry |
| `Campaign` | Event brief, budget, goal, status and plan version |
| `Recommendation` | Channel, audience, rationale, allocation, CPR, forecast and selection |
| `Asset` | Current campaign asset and approval state |
| `AssetVersion` | Immutable snapshot of generated, edited or regenerated content |
| `Approval` | Approval tied to one exact asset version and validation snapshot |
| `AuditLog` | User, action, entity and timestamp |
| `Launch` | Unique simulated launch record and live manifest |

Money is stored as integer cents. Event timestamps are stored in UTC with the event's IANA timezone. Asset content is stored as JSON because ads, landing pages and registration forms have different structures.

## Security and workflow integrity

- Protected campaign APIs check the authenticated session and Marketing role on the server. UI restrictions are not the authorization boundary.
- Passwords are stored as bcrypt hashes. Session cookies are HTTP-only; only a hash of the session token is stored in the database.
- Campaign budget and recommendation rules are validated on the server.
- Editing or regenerating an asset creates a new `AssetVersion` and requires fresh approval.
- Changing the channel plan increments its version, invalidates the prior plan approval and deactivates assets tied to the old plan.
- Approval is associated with the exact asset version and a validation snapshot.
- Launch rechecks the current plan, required assets, current versions, approval records and content before writing the launch manifest.
- Launch is simulated; no external advertising platform is contacted.
- Important campaign, editing, approval and launch actions are written to the audit log.

## Compliance rules

The server-side policy layer checks:

1. Google Search headline length: maximum 30 characters.
2. Google Search description length: maximum 90 characters.
3. Configured prohibited admission, acceptance, employment, placement, salary, promotion and guaranteed-outcome promises.
4. A required `emailConsent` checkbox in the registration form.

The policy matcher is deterministic and pattern-based. It is a prototype safeguard, not legal advice or a guarantee that every misleading claim will be detected.

## Local setup

### Prerequisites

- Node.js 20.19 or newer.
- npm.
- A PostgreSQL database (Neon or local PostgreSQL).

### Setup

```bash
npm install
cp .env.example .env
npm run db:setup
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Before running `npm run db:setup`, edit `.env` and provide:

```env
DATABASE_URL="your-postgresql-connection-string"
AUTH_SECRET="a-random-secret-of-at-least-32-characters"
GENERATOR_PROVIDER="template"
```

For Groq generation, also provide `GROQ_API_KEY`, `GROQ_MODEL` and `GROQ_BASE_URL` as shown above. Do not commit `.env` or real credentials.

`db:setup` generates Prisma Client, applies development migrations and runs the seed script. Open [http://localhost:3000](http://localhost:3000).

### Demo accounts

The seed script creates fictional review accounts:

| Role | Email | Password |
|---|---|---|
| Marketing | `marketing@example.edu` | `DemoMarketing2027!` |
| Admissions Advisor | `advisor@example.edu` | `DemoAdvisor2027!` |

These are demo credentials only. Change or disable them before exposing a public environment.

## Tests

Run the suite with:

```bash
npm test
```

The current test suite contains **31 Vitest tests**:

- `tests/auth.test.ts` — role-policy tests.
- `tests/policy.test.ts` — character limits, prohibited claims, consent, budget and workflow rules.
- `tests/template-generator.test.ts` — offline recommendations, budget allocation, CPR calculations and generated assets.

The suite has been run locally with 31 passing tests. The Groq adapter is not live-tested by this suite because it requires an external API key. Database-backed end-to-end tests and browser-level tests would provide additional confidence.

Other useful checks:

```bash
npm run typecheck
npm run build
```

## Deployment

1. Create or select a hosted PostgreSQL database.
2. Push the repository to GitHub and import it into Vercel.
3. Set `DATABASE_URL`, `AUTH_SECRET` and `GENERATOR_PROVIDER` in the Vercel environment variables. Add the Groq variables only when using Groq.
4. Apply committed migrations to the production database with `npx prisma migrate deploy`.
5. Seed the demo accounts if required with `npm run db:seed`, then deploy and verify both roles.

Use a production database URL accessible from Vercel. Do not use `localhost` for a deployed application. Keep preview and production data separate where possible.

## Limitations and future work

- **CPR estimates:** Values are configurable assumptions, not live advertising benchmarks or predictions learned from university campaign history.
- **Compliance:** The prohibited-claim checker uses deterministic patterns and may not recognize every semantic variation. A production policy should be reviewed and maintained by compliance stakeholders.
- **Launch:** Publishing is simulated. Real Meta, LinkedIn, Google Ads and email integrations are outside this prototype.
- **Test coverage:** The current 31 tests cover unit-level policies and template generation. Live Groq integration, database-backed API flows and browser end-to-end journeys are useful next additions.
- **Optional chat:** The natural-language chat stretch feature is not included; the required form-based workflow is implemented first.

## Key technical decisions

- **Modular monolith:** Keeps deployment simple while separating campaign, generation, policy and launch responsibilities.
- **Template-first generation:** Keeps the required workflow usable without API keys or network access.
- **Groq behind the same interface:** Allows optional LLM generation without coupling campaign services to a specific provider.
- **Deterministic calculations and server-side gates:** The model does not control budgets, approvals or launch eligibility.
- **Version-specific approvals:** Approval applies to the exact content that was reviewed.
- **Integer money storage:** Avoids floating-point rounding in budget calculations.

## AI coding tools

AI coding tools were used to assist with implementation, debugging and documentation. The application behavior, business rules and test results should be assessed from the source code and reproducible commands in this repository.
