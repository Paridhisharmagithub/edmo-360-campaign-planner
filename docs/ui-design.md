# EDMO 360 — UI Design System

## Design direction: Botanical editorial

The earlier cool navy/purple direction has been replaced with a warmer and more grounded visual system. The product should feel like a considered B2B workspace for a university marketing team rather than a generic AI console.

## Color tokens

| Token | Value | Usage |
|---|---|---|
| Evergreen | `#183B31` | Primary navigation and primary action |
| Deep evergreen | `#102A23` | Sidebar and dark brand panel |
| Mineral canvas | `#F4F3EC` | Page background |
| Warm ivory | `#FFFEFA` | Main cards and editor surfaces |
| Leaf | `#B8D76C` | Focus, key action accent and positive progress |
| Leaf wash | `#F1F7E5` | Selected rows and soft highlights |
| Clay | `#C9785C` | Secondary expressive accent |
| Muted blue | `#547D8A` | Informational states |
| Ink | `#1C2924` | Primary text |
| Muted text | `#78847C` | Helper labels and metadata |
| Border | `#E5E5DA` | Card and field boundaries |

## Typography and surfaces

- System sans-serif typography, strong editorial page titles and compact uppercase section labels.
- Warm off-white surfaces with fine neutral borders.
- Medium radius cards and restrained shadows; no excessive floating glass panels.
- Primary buttons are evergreen; secondary action buttons use leaf accent.
- Green success, clay/red error and amber warning states are used semantically, not decoratively.

## Screen intent

1. **Login:** Branded split layout with workflow preview, demo roles and a clear sign-in form.
2. **Dashboard:** Live KPI cards, campaign portfolio, recent statuses and a clear next action.
3. **Campaign portfolio:** Search, status filter, budget, date, goal and workflow status.
4. **Brief builder:** Form and live brief summary side by side.
5. **Planner:** Six recommendation rows with editable paid budget, selection, CPR, estimated registrations and a goal/budget summary.
6. **Asset studio:** Asset navigation on the left, editor/preview and compliance feedback on the right.
7. **Launch review:** Explicit checklist, simulation notice and confirmation action.
8. **Audit trail:** Chronological action, actor and timestamp details.

## Interaction principles

- The workflow progress rail is visible while reviewing a campaign.
- Selected options and remaining budget update immediately in the planner.
- Unsaved edits are visible and prevent approval/launch until saved.
- Validation issues explain the field and reason; the server remains authoritative.
- Approved assets show their exact version, and editing returns them to pending review.
- Responsive navigation collapses on smaller screens; wide planning tables scroll horizontally instead of compressing critical columns.
