# Perry Matilda — Implementation Progress

## Completed Prior to Master Brief
- Storefront, catalog, cart/checkout, RBAC, 100+ Drizzle tables, dev in-memory fallbacks.
- Service Centre foundation (11 services, 39 `/api/v1` endpoints, Reference-1 card designer, HTML SMTP emails).
- Adjacent hubs: `/advice`, `/sourcing`, `/support`, `/my-projects`, `/partners`, `/AdminServiceCentre`, `/AdminEmails`.
- Storefront minimalism cleanup (removed seasonal header ribbon, Why Choose Us infographic, category counts & taglines).

## Task 1 — Vertical Slice Foundation (Completed & Verified)
- [x] Living architecture & specification documents.
- [x] `shared/formEngine/` (30 field types, AND/OR evaluator, repeatable groups, calculator, validator, unit tests).
- [x] Additive `departments`, `form_definitions`, `form_versions` Drizzle tables + fallback + API endpoints.
- [x] Minimal 7-division `/services` discovery portal + `pantry-solutions` card preset.
- [x] `DynamicFormEngine` UI wired for `site-measurement`, `pantry-solutions`, and `repair-and-parts`.
- [x] Suppress decorative seasonal snowflakes on customer forms and admin consoles.

## Task 2 — Private File Upload & Authorized Download Pipeline (Completed & Verified)
- [x] Non-public storage root (`.private-uploads`, ignored in `.gitignore`, never served via static routes).
- [x] Magic-byte file signature validation (JPG, PNG, WebP, GIF, PDF allowed; SVG, HTML, JS, executables rejected), 10 MB cap, SHA-256 checksums, path traversal confinement.
- [x] `POST /api/v1/uploads/private`, `GET /api/v1/uploads/private/:uploadRef`, `DELETE /api/v1/uploads/private/:uploadRef` with owner / company / staff / `X-Resume-Token` checks, `nosniff`, and `Cache-Control: private, no-store`.
- [x] `DynamicFormEngine` wired to real authenticated multipart uploads (`authFetch`) with inline upload progress, verified reference badge, and remote delete.

## Task 3 — Unified Durable SMTP Queue Worker & 16 Templates (Completed & Verified)
- [x] Canonical 16 lifecycle email events and responsive HTML + plain-text templates (`shared/serviceEmailTemplates.ts`) with full HTML/URL escaping.
- [x] Durable queue worker (`backend/services/emailWorker.ts`) with idempotent `queueKey`, suppression checks, exponential backoff retries (`1m -> 5m -> 15m -> 60m -> 360m -> FAILED`), and delivery logs.
- [x] Outbox pattern wired into both `POST /requests` and `PATCH /requests/:id` submit transitions.
- [x] Admin routes (`requireAdminOrStaff`) for templates, queue snapshot, process, retry, SMTP verify, and test email.

## Task 4 — No-Code Admin Form Builder & Lifecycle Messaging Console (Completed & Verified)
- [x] Shared Zod validation schemas (`shared/formEngine/builderSchema.ts`) for form drafts, immutable version publishing, and customer/internal request messaging.
- [x] Versioned `form_definitions` / `form_versions` repository (`backend/db/formAndMessageRepositories.ts`) with Drizzle + dev memory fallback; live published forms automatically serve on `GET /services/:slug/form` and validate `POST /requests`.
- [x] Admin Form Builder (`AdminFormBuilder.tsx`) inside `AdminServiceCentre`: stages, 30 field types, options/swatches, conditional visibility rules, live `DynamicFormEngine` preview, and immutable version history restore.
- [x] Lifecycle Messaging & Email Queue Console (`AdminMessagingConsole.tsx`): internal notes vs customer messages, optional queued lifecycle email dispatch, SMTP verify/test, retry queue table, and sandboxed previews for all 16 templates.
- [x] Customer-visible `Messages` thread and reply form on `ServiceRequestStatus.tsx` with strict server-side exclusion of internal notes.

## Task 5 — Extended Service Form Configurations (Completed & Verified)
- [x] Added 7 new dynamic form definitions (`shared/formEngine/extendedDefinitions.ts`): `wardrobes`, `kitchen-cabinets`, `office-furniture`, `interior-packages`, `damaged-delivery`, `fault-diagnosis`, and `maintenance-agreements`.
- [x] Registered all 7 forms in `PUBLISHED_FORM_DEFINITIONS`, added matching `DEFAULT_SERVICE_DEFINITIONS` entries (IDs 13–19 with division codes and `hasDynamicForm: true`), and added matching horizontal card presets in `DEFAULT_SERVICE_CARD_CONFIGS`.
- [x] Added unit tests (`shared/formEngine/extendedDefinitions.test.ts`) verifying Zod builder compatibility, division mapping, card presets, conditional logic, repeatable area calculation, and claim photo requirements.



