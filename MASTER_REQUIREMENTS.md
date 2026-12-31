# Perry Matilda — Master Requirements

## Objective
Unify Perry Matilda into a minimalist furniture e-commerce, interior solutions, custom manufacturing, project management, and after-sales service operations platform.

## 7 Service Divisions
| Code | Division | Key Services |
|---|---|---|
| `C` | Claims & Complaints | Complaints, warranty claims, returns, replacements, refunds, damaged/missing deliveries |
| `R` | Field Services | Repairs, fault diagnosis, assembly, installation, restoration, site measurements, relocation, disposal |
| `M` | Care & Maintenance | Maintenance agreements, deep cleaning, furniture care, preventive maintenance |
| `DQ` | Advice & Sourcing | Product advice, material samples, spare parts, sourcing, quotations, bulk RFQ |
| `PL` | Projects & Logistics | Interior design consultations, project estimates, fit-outs, custom manufacturing, delivery scheduling |
| `A` | Account & Requests | Appointment rescheduling, cancellations, order tracking, service tracking, callbacks |
| `E` | E-Commerce & Custom | Furniture shopping, pantry solutions, wardrobes, kitchen cabinets, custom furniture, office furniture, interior packages, custom manufacturing enquiries |

## Non-Negotiable Principles
1. Preserve working storefront, auth, DB, and adjacent hub workflows.
2. Minimal UI: short titles, concise labels, zero clutter/long descriptions by default.
3. Configuration-driven versioned forms (`shared/formEngine/`) — never hardcode identical forms.
4. Save business records + audit trail before attempting SMTP delivery (outbox pattern).
5. Strict RBAC, private upload isolation, HTML email escaping, and idempotent submissions.
6. Suppress decorative floating motion overlays inside customer forms and admin consoles.
