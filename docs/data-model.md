# EDMO 360 — Data Model

## Entity relationships

```mermaid
erDiagram
  USER ||--o{ SESSION : has
  USER ||--o{ CAMPAIGN : creates
  USER ||--o{ APPROVAL : approves
  CAMPAIGN ||--o{ RECOMMENDATION : contains
  CAMPAIGN ||--o{ ASSET : contains
  CAMPAIGN ||--o{ AUDIT_LOG : records
  CAMPAIGN ||--o| LAUNCH : has
  RECOMMENDATION ||--o{ ASSET : informs
  ASSET ||--o{ ASSET_VERSION : versions
  ASSET_VERSION ||--o| APPROVAL : receives
  USER ||--o{ ASSET_VERSION : edits
  USER ||--o{ AUDIT_LOG : performs
  USER ||--o{ LAUNCH : initiates
```

## Models

| Model | Purpose | Key constraints |
|---|---|---|
| User | Identity, password hash and role | Unique email |
| Session | Opaque login session | Unique token hash; indexed expiry |
| Campaign | Event brief, goal, budget and lifecycle | Plan version and approved plan version |
| Recommendation | Channel rationale and estimated economics | CPR stored per recommendation |
| Asset | Current version and active campaign asset | Status and approved-version pointer |
| AssetVersion | Immutable generated/edited/regenerated content | Unique `(assetId, version)` |
| Approval | Human approval of an exact content version | Unique `assetVersionId` |
| AuditLog | Append-only actor/action/timestamp data | Indexed by campaign and timestamp |
| Launch | Simulated live manifest | Unique `campaignId` |

## Data decisions

- Currency uses integer cents.
- `Campaign.eventStartsAt` stores UTC; `Campaign.timezone` preserves the original IANA timezone.
- Channel recommendations and asset content are typed at the application boundary; asset `content` is JSON because the fields vary by asset type.
- `AssetVersion.content` is an immutable content snapshot.
- `Approval.validationSnapshot` stores the validation result at the moment that exact version was approved.
- `Launch.liveManifest` stores the exact approved asset version IDs, titles, channels and content recorded as live.
- Audit rows are inserted by backend mutations and are not editable from the UI.
