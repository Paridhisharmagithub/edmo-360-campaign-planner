# EDMO 360 — Campaign Studio

**Turn a university event brief into an explainable, compliant and launch-ready campaign plan — with a person approving every important decision.**

EDMO 360 Campaign Studio is a full-stack campaign-planning prototype for **Connected University**, a fictional institution. A Marketing user enters an event brief; the system recommends channels and budget allocations, forecasts registrations from explicit cost-per-registration assumptions, generates editable campaign assets, validates them against policy and allows a simulated launch only after every current asset version has been approved.

> **Product principle:** AI proposes. The application validates. A Marketing user approves. Generation never counts as approval.

## Product capabilities

- **Brief builder:** Event type, program, title, date/time, timezone, target audience, registration goal and paid budget.
- **Explainable channel planning:** Six channel options (Meta, LinkedIn, Google Search, retargeting, organic social and email), each with audience fit, rationale, editable allocation, CPR assumption and estimated registrations.
- **Asset studio:** One ad for each selected channel, one landing page and one registration form. Assets can be edited or regenerated.
- **Compliance checks:** Google Search headline (30 characters) and description (90 characters) limits, prohibited admission/outcome promises, and required email consent.
- **Human approvals:** Plan approval and individual asset-version approvals are enforced by the server.
- **Simulated launch:** Final confirmation, transactional launch record and an immutable manifest of the exact approved asset versions.
- **Role access:** Marketing has planner access. Admissions Advisor is blocked in the UI and every protected API.
- **Audit trail:** Actor, timestamp, action and entity details for campaign creation, plan changes, edits, regeneration, approvals and launch.
- **Two generation providers:** Offline template generation (default) and optional Groq generation behind the same interface.

## Product workflow

```text
Sign in as Marketing
       |
       v
Create event brief
       |
       v
Generate 4–6 channel recommendations
       |
       v
Select channels + edit paid budget allocations
       |
       v
Approve plan
       |
       v
Generate ads + landing page + registration form
       |
       v
Edit / regenerate each asset
       |
       v
Server-side compliance checks
       |
       v
Approve every current asset version
       |
       v
Final launch confirmation
       |
       v
Simulated launch + audit record + live manifest
```

Saving channel-selection and budget edits updates the complete recommendation set in one transaction, increments the plan version once and invalidates the plan approval. Assets tied to an old plan are made inactive. Editing or regenerating an asset creates a new immutable version and clears the current approval. Launch re-reads the database and validates the current plan, required asset set, current asset versions, approval records and content inside a single serializable transaction.

## UI direction

The interface uses a **botanical editorial** visual system rather than a typical purple AI dashboard:

- Deep evergreen navigation for a calm, institutional anchor.
- Warm mineral/ivory surfaces to make the workspace feel less sterile.
- Leaf-green and muted chartreuse for primary actions and positive progress.
- Restrained clay/terracotta for warnings and blocked states.
- Clear typographic hierarchy, fine borders, generous spacing and compact data displays.
- Responsive layouts for the dashboard, campaign portfolio, brief builder, planner, asset studio and launch review.

See [`docs/ui-design.md`](docs/ui-design.md) for design tokens and screen intent.

For a natural Indian review experience, interface numbers and dates use `en-IN` formatting, demo identities use Indian names, and the brief workflow includes India Standard Time (IST) as the default timezone. The fictional university and campaign budget model remain USD-based.

## Tech stack

| Layer | Technology | Why it is used |
|---|---|---|
| Web app | Next.js 16 App Router + React 19.3 | Frontend and server-side API in one deployment |
| Language | TypeScript | Shared, explicit application contracts |
| UI | Tailwind CSS + custom CSS + Lucide | Responsive components and consistent visual language |
| Database | PostgreSQL (Neon recommended) | Durable relational data |
| ORM | Prisma 7 + PostgreSQL driver adapter | Schema, migrations and typed queries |
| Input validation | Zod | Validates incoming API data and Groq outputs |
| Authentication | Opaque database-backed sessions | Secure login and server-side role checks |
| Generation | `TextGenerator` interface | Provider-independent recommendation and asset generation |
| Optional LLM | Groq Chat Completions API | Contextual copy and channel reasoning |
| Tests | Vitest | Deterministic policy and generator tests |
| Deployment | Vercel | Next.js hosting |

## Quick start

### Prerequisites

- Node.js **20.19+** (22.12+ recommended; Prisma 7 requires Node 20.19+, 22.12+ or 24+).
- PostgreSQL database. A hosted Neon database is convenient.
- npm.

### Setup — four commands

```bash
npm install
npm exec -- sh -c "cp .env.example .env" # macOS/Linux
npm run db:setup
npm run dev
```

On Windows PowerShell, replace the copy command with `Copy-Item .env.example .env`. This setup is five commands or fewer when the copy command is counted separately.

Before `db:setup`, edit `.env` and set `DATABASE_URL` and a long random `AUTH_SECRET`. Node 20.18 is not sufficient for Prisma 7: use Node 20.19+ or Node 22.12+. If your hosted PostgreSQL role cannot create Prisma’s temporary shadow database during `migrate dev`, create a separate database and set `SHADOW_DATABASE_URL`; never point it at the same database as `DATABASE_URL`. The `db:setup` script generates the Prisma client, applies both migrations and seeds the fictional demo accounts/campaign. Open `http://localhost:3000`.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Marketing | `marketing@example.edu` | `DemoMarketing2027!` |
| Admissions Advisor | `advisor@example.edu` | `DemoAdvisor2027!` |

The advisor account is intentionally restricted. These credentials are fictional review credentials; change or disable them before using a public production environment.

## Generation configuration

### Offline template provider (default)

```env
GENERATOR_PROVIDER="template"
```

No LLM key or external model call is required. The template provider returns six channel recommendations, campaign copy, a landing page and a registration form.

### Optional Groq provider

Create a Groq API key in the [Groq Console](https://console.groq.com/keys), then set:

```env
GENERATOR_PROVIDER="groq"
GROQ_API_KEY="your-groq-api-key"
GROQ_MODEL="openai/gpt-oss-20b"
GROQ_BASE_URL="https://api.groq.com/openai/v1"
```

The Groq adapter calls the OpenAI-compatible Chat Completions endpoint from server-side code. The model improves channel-specific audience descriptions, rationales and creative copy. The application retains deterministic control over CPR assumptions, budget arithmetic, selected-channel rules, content validation, approvals and launch. Groq output is parsed and validated with Zod before it is used.

The Groq provider is **explicitly selected**. If its key is missing or the provider request fails, the operation returns an error; it does not silently switch to templates. Set `GENERATOR_PROVIDER=template` to run offline. This keeps provider behavior transparent and avoids hiding configuration problems.

Official provider references: [Groq API compatibility](https://console.groq.com/docs/openai), [Chat Completions API](https://console.groq.com/docs/api-reference), [Supported models](https://console.groq.com/docs/models), [Structured Outputs](https://console.groq.com/docs/structured-outputs).

## Architecture

The application is a **modular monolith**: one Next.js deployment and one PostgreSQL database, with distinct modules for authentication, campaign planning, generation, policy validation, approvals and launch.

```mermaid
flowchart TB
  User[Marketing User / Admissions Advisor] --> UI[Next.js UI]
  UI --> API[Next.js Route Handlers]
  API --> Auth[Session + Role Authorization]
  Auth --> Services[Campaign and Generation Services]
  Services --> Planner[Recommendation / Budget Logic]
  Services --> Assets[Asset Generation / Versioning]
  Services --> Policy[Compliance and Approval Policies]
  Services --> Launch[Launch Service]
  Services --> Generator[TextGenerator Interface]
  Generator --> Template[Template Generator - Offline]
  Generator --> Groq[Groq Generator - Optional]
  Services --> DB[(PostgreSQL)]
  Policy --> DB
  Launch --> DB
  Audit[Audit and Approval Records] --> DB
```

Details: [`docs/architecture.md`](docs/architecture.md).

## Data model

The Prisma schema contains nine models:

| Model | Responsibility |
|---|---|
| `User` | Fictional identity, password hash and role |
| `Session` | Hashed opaque session token and expiry |
| `Campaign` | Brief, budget, goal, status and plan-version approval |
| `Recommendation` | Channel, audience, rationale, fit, budget, CPR, forecast and selection |
| `Asset` | Current creative asset, active flag, type, channel and approval pointer |
| `AssetVersion` | Immutable content snapshot for every generated, edited or regenerated version |
| `Approval` | Approval record linked to one exact asset version, user and validation snapshot |
| `AuditLog` | Append-only user action history |
| `Launch` | One simulated launch record with the exact live asset manifest |

Money is stored as integer cents. Event start time is stored in UTC alongside its original timezone. Asset content is JSON because each asset type has a different shape. See [`docs/data-model.md`](docs/data-model.md).

## Planning assumptions

The CPR values are **illustrative configuration inputs**, not live advertising benchmarks or guaranteed results. For a paid channel:

```text
estimated registrations = floor(allocated budget cents / CPR cents)
```

The paid budget is allocated across the four paid channels: Meta, LinkedIn, Google Search and retargeting. Email and organic social are available as owned channels with zero paid-media allocation by default. Their budget-based forecast is therefore zero; the application does not imply that owned-channel reach is free to operate or guaranteed to convert.

The registration estimates are planning projections only. Actual campaign performance would require first-party conversion data and platform attribution.

## Compliance and approval gates

The backend is the authority for every gate:

1. Google Search headline is at most 30 Unicode code points.
2. Google Search description is at most 90 Unicode code points.
3. Copy cannot promise admission, acceptance, employment, placement, salary, promotion or guaranteed career outcomes.
4. Registration form contains an `emailConsent` checkbox with `required: true`.
5. Plan approval requires 4–6 recommendations, at least one selected channel and selected paid allocation within the campaign budget.
6. Asset approval revalidates the current content version and creates a separate `Approval` record for that exact `AssetVersion`.
7. Editing/regeneration creates a new version and resets current approval.
8. Plan changes increment the plan version, invalidate prior plan approval and deactivate assets generated from an old plan.
9. Launch rechecks the current plan, exactly one ad per selected channel, exactly one landing page, exactly one registration form and every active asset. It requires current-version approval records and fresh validation.
10. A unique `Launch.campaignId` prevents duplicate launches.

The prohibited-claim matcher is deterministic and conservative. It is not an LLM compliance authority. In a production environment, the policy vocabulary should be reviewed by legal/compliance stakeholders and managed as versioned policy configuration.

## Roles and security

- **Marketing:** can create briefs, generate plans/assets, edit, regenerate, approve and simulate launch.
- **Admissions Advisor:** cannot use the campaign planner, including read and mutation APIs.
- Session cookies are HTTP-only, same-site and secure in production. Only a hash of the opaque session token is stored in PostgreSQL.
- Passwords are stored as bcrypt hashes.
- Role checks run in protected Route Handlers, not just in the UI.
- Mutations to approvals and launches are transactional.
- Groq credentials are read only in server-side code. Never use `NEXT_PUBLIC_` for secrets.
- `.env` is ignored by Git; only `.env.example` is committed.

## Tests

Run the automated suite with:

```bash
npm test
```

The repository includes 38 deterministic Vitest cases across role policy, copy validation, budget rules, launch invariants, offline generation and API workflow gates. Channel-mix edits are submitted as one batch API request so all recommendation changes and plan invalidation commit together or not at all. The suite exercises:

- Google headline and description character boundaries.
- Prohibited admission/outcome claim detection.
- Required email-consent presence.
- Selected-budget and channel-selection rules.
- Launch approval, plan-version, asset-version and duplicate-launch gates.
- Marketing vs Admissions Advisor permission policy.
- Actual protected route-handler responses for Admissions Advisor recommendation, asset approval and launch requests.
- Invalid asset approval, pending-asset launch blocking and fully approved launch API behavior.
- Editing an approved asset and resetting it to pending.
- Template provider channel coverage, paid-budget allocation, CPR arithmetic and required form consent.

## Deployment

1. Create a PostgreSQL database (Neon recommended).
2. Push this repository to GitHub.
3. Import the repository into Vercel.
4. Configure `DATABASE_URL`, `AUTH_SECRET`, `GENERATOR_PROVIDER` and (only if using Groq) `GROQ_API_KEY` and `GROQ_MODEL` in Vercel project environment variables.
5. Apply migrations with `npx prisma migrate deploy` from a database-connected environment, seed demo accounts if required with `npm run db:seed`, and deploy.
6. Verify both demo roles and complete a full campaign-to-launch walkthrough on the deployed URL.

Keep a separate development database and production database. Do not commit real keys, passwords or student data.

## Assignment approach and coverage

The implementation follows the assignment's required sequence: create a brief, generate 4–6 explainable recommendations, compare the selected-channel forecast with the registration goal, approve a plan, generate and edit assets, run server-side checks and approvals, confirm launch and inspect the audit trail.

| Assignment area | Repository assessment |
|---|---|
| Brief form: event type, program, title, date/time, audience, goal and paid budget | Implemented |
| 4–6 channel recommendations with audience and rationale | Implemented, including Meta, LinkedIn, Google Search, retargeting, organic social and email |
| Editable budgets and CPR-based registration estimates | Implemented; estimates are planning assumptions rather than live advertising forecasts |
| Channel selection and plan approval | Implemented behind API and workflow checks |
| Channel ad copy, landing page and registration form | Implemented as generated, editable and regeneratable asset versions |
| Google character limits, prohibited claims and email consent | Implemented in deterministic server-side policy validation |
| Launch only after all asset approvals | Implemented in transactional launch validation |
| Marketing full access; Admissions Advisor blocked | Implemented in UI routing and server role guards |
| Approval, edit and launch audit | Implemented for important campaign operations |
| PostgreSQL/file persistence | Implemented with PostgreSQL and Prisma |
| Template and optional LLM text providers behind one interface | Implemented with template and optional Groq adapters |
| Meaningful tests | At least the assignment minimum: 38 Vitest cases are present in this repository |
| Natural-language chat | Optional stretch; not implemented |

This is a source-grounded assessment, not a claim that every deployed environment has been independently exercised.

## Backend review and reliability approach

- Recommendation generation uses bulk recommendation inserts (`createMany`) rather than an N-write loop in the relevant generation paths.
- Recommendation updates and plan approval apply budget/selection validation; plan approval is not UI-only.
- Plan changes use plan-version checks and deactivate assets created from an older plan.
- Launch validation checks the campaign state, required asset set, current asset versions and approvals.
- Edits and regeneration create immutable asset versions; approval is tied to an exact version.
- Campaign operations write audit records in the database.
- A `Recommendation` unique constraint for `(campaignId, channel)` is declared in `prisma/schema.prisma`. Before applying to production, reconcile the checked-in migration SQL with that Prisma schema: the checked-in initial migration SQL in this repository does not contain that recommendation index. This can otherwise create schema/migration drift.

## Remaining loopholes and intended next improvements

1. **Compliance is pattern-based.** It catches known prohibited phrases and limits, but cannot semantically understand every misleading promise. It should not be described as legal/compliance certification.
2. **Forecasting uses configured assumptions.** CPR and fit values are not trained on institution history or live advertising performance.
3. **Launch is simulated.** The repository records what would go live; it does not publish to external advertising platforms.
4. **Test depth should expand further.** Handler-level tests cover role and workflow gates with mocked Prisma boundaries, while database-backed API/integration tests and a Playwright end-to-end walkthrough should be added for production-grade confidence.
5. **The optional chat workflow is absent.** Required workflow scope was prioritized.
6. **Deployment verification remains environment-specific.** The PostgreSQL-backed workflow, both roles and the deployed URL must be verified separately.

The repository now contains 38 Vitest cases, including handler-level API workflow tests. Database-backed API tests would provide a stronger check of Prisma transactions and schema constraints than mocks alone.

## Verification status

| Check | Status |
|---|---|
| Local Vitest suite | Passed: 38 cases |
| TypeScript check | Passed |
| Production Next.js build | Passed locally after stopping the dev server that locked the Prisma engine |
| Live PostgreSQL integration | Not verified from this README-only environment |
| Deployed URL / Vercel walkthrough | Not claimed until production database and environment variables are configured |
| Admissions Advisor API and UI walkthrough | Source-guarded; requires deployed or local database verification |

Before submission, verify in the deployed environment:

- the complete Marketing brief-to-launch walkthrough;
- Admissions Advisor UI/API denial;
- PostgreSQL persistence across reloads and deploy restarts;
- environment variables and secret handling;
- no `.env` or real credentials in Git/client bundles; and
- the deployed URL in the GitHub repository submission.

## AI coding tools used

GitHub Copilot / an AI coding assistant was used to help inspect and refactor the Next.js codebase, review server-side gates, draft documentation and identify tests and README gaps. Business rules, database changes and final behavior are repository code that should be reviewed and validated: generated suggestions were not treated as proof of correctness. The application itself uses either the required deterministic template generator or an explicitly configured optional Groq provider behind the same interface; AI output never bypasses server-side policy, role or approval checks.

## Key technical decisions

- **Modular monolith over microservices:** one deployable app is easier to reason about within a two-day assignment while retaining clear domain boundaries.
- **Template generation first:** the required workflow is demonstrable without external API keys or network calls.
- **Groq as an optional adapter:** LLM use is explicit and isolated behind the same interface as template generation.
- **Deterministic business arithmetic:** the model never determines money, CPR math or actual registration forecasts.
- **Independent validation:** generated copy is untrusted and must pass the policy engine.
- **Version-specific approvals:** approval applies to exact content, not merely an asset identifier.
- **Server-side authorization:** UI restrictions improve experience; APIs independently enforce roles.
- **Integer money storage:** avoids floating-point rounding in budget allocation.
- **Simulated launch:** external advertising accounts are outside the assignment scope.


## What I would build next

1. Official publishing adapters for Meta, LinkedIn and Google with platform-specific previews and credential scopes.
2. CPR estimates trained on the institution's historical conversion data with confidence ranges.
3. A versioned compliance-policy manager with reviewer sign-off.
4. Campaign analytics and closed-loop budget recommendations from real attribution data.
5. A natural-language campaign brief assistant that proposes changes but still requires explicit confirmation before plan approval, asset approval or launch.

