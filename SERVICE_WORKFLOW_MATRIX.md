# Perry Matilda — Service Workflow Matrix

## Standard Lifecycle Statuses
`DRAFT` -> `SUBMITTED` -> `RECEIVED` -> `UNDER REVIEW` -> `ADDITIONAL INFORMATION REQUIRED` -> `ASSIGNED` -> `QUOTATION PENDING` -> `QUOTATION SENT` -> `CUSTOMER APPROVAL PENDING` -> `PAYMENT PENDING` -> `SCHEDULED` -> `IN PROGRESS` -> `COMPLETED` -> `CLOSED` | `CANCELLED` | `REJECTED`.

## Task 1 Proof-of-Architecture Services
| Slug | Division | Stages Enabled | Repeatable / Conditional Highlights |
|---|---|---|---|
| `site-measurement` | `R` | `01 Service` -> `02 Rooms` -> `03 Files` -> `04 Schedule` -> `05 Contact` -> `06 Review` | Repeatable **Room records** (L×W×H, auto sq ft calc); lift-access warning when floor > ground |
| `pantry-solutions` | `E` | `01 Kitchen` -> `02 Spec` -> `03 Files` -> `04 Schedule` -> `05 Contact` -> `06 Review` | Conditional plumbing/electrical specs when sink, hob, or built-in appliances selected |
| `repair-and-parts` | `R` | `01 Issue` -> `02 Warranty` -> `03 Photos` -> `04 Schedule` -> `05 Contact` -> `06 Review` | Conditional warranty ref + invoice upload (`under_warranty`); part qty (`spare_part`) |

## Existing Connected Hubs (Preserved)
- `/advice`: Product advice, samples, room plan versions, compatibility checks, studio visits.
- `/sourcing`: Bulk RFQ/BOQ, stock holds, SKU substitutions, supplier milestones.
- `/support`: Complaints, warranty claims, returns, replacements, refunds, callbacks.
- `/my-projects`: Project milestones, change orders, snags, document vault.
- `/partners`: Trade applications, assignments, availability, commercial review.
