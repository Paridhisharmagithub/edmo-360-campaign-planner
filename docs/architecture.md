# EDMO 360 — Architecture

## Architecture style

EDMO 360 uses a modular monolith: a single Next.js application, a single PostgreSQL database and explicit module boundaries. There is no need for microservices or a separate Python backend for this scope.

## Runtime request flow

1. A user interacts with a Next.js page.
2. The browser sends a request to a Route Handler.
3. The Route Handler validates the request payload and calls `requireMarketing()`.
4. The Route Handler invokes the generator service or the focused domain operation for the resource.
5. Domain policies validate campaign state, copy, budget or launch conditions.
6. Prisma reads/writes PostgreSQL.
7. Critical state changes and audit records are committed together in serializable transactions.
8. A typed JSON response updates the UI.

## Module boundaries

| Module | Responsibility | Must not do |
|---|---|---|
| `src/app/` | Pages and HTTP entry points | Own policy decisions in client state |
| `src/components/` | Shared presentation components | Query the database |
| `src/lib/auth/` | Session creation and authorization guards | Trust a client-supplied role |
| `src/server/services/` | Convert persisted campaign context and orchestrate provider-backed generation | Expose credentials to browser code |
| `src/lib/generation/` | Provider-neutral generation contract and adapters | Approve content or launch campaigns |
| `src/lib/validation/` | Deterministic policy and workflow gates | Call an LLM to decide policy compliance |
| `src/lib/db/` | Prisma client | Be imported into Client Components |
| `prisma/` | Relational schema, migrations and demo seed | Store real student information |

## Generator strategy

`TextGenerator` exposes `generateRecommendations()` and `generateAssets()`.

- `TemplateGenerator` is deterministic and offline. It is the default provider.
- `GroqGenerator` calls Groq Chat Completions from the server. It enriches audience and rationale text and drafts creative assets. Zod validates returned data.
- `getTextGenerator()` selects one implementation from `GENERATOR_PROVIDER`.

A Groq failure is returned as an operation error. The application does not silently switch providers. The user can explicitly choose template mode in configuration.

Budgets, CPR assumptions, forecast arithmetic, validation and approval state are not delegated to the LLM.

## Workflow invariants

- Only Marketing users may read or mutate planner resources.
- Plans have a monotonically increasing `planVersion`.
- `approvedPlanVersion` must equal `planVersion` before asset generation and launch.
- Assets have monotonically increasing versions.
- An `Approval` points to one `AssetVersion` and stores the validation snapshot.
- Editing/regenerating content creates a new version and clears the asset's current approval fields.
- Assets generated for an old plan become inactive when the plan changes.
- Launch re-reads current state and revalidates everything inside a serializable transaction.
- `Launch.campaignId` is unique.

## Generation request flow

```mermaid
sequenceDiagram
  participant UI as Campaign UI
  participant API as Route Handler
  participant Auth as Authorization
  participant Service as Generation Service
  participant Provider as Template or Groq
  participant DB as PostgreSQL

  UI->>API: Generate plan / assets
  API->>Auth: requireMarketing()
  Auth-->>API: Marketing user
  API->>Service: Brief + selected options
  Service->>Provider: Generate structured output
  Provider-->>Service: Recommendations / drafts
  Service-->>API: Validated application types
  API->>DB: Persist records + audit event
  DB-->>API: Saved records
  API-->>UI: JSON response
```

## Deployment boundary

Vercel hosts the Next.js application. Neon hosts PostgreSQL. `DATABASE_URL`, `AUTH_SECRET` and optional `GROQ_API_KEY` are configured as server-side environment variables. The app does not require a file-based production datastore.
