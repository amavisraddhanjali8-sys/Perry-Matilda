# Perry Matilda — System Architecture

## Stack
- **Frontend**: React 19, TypeScript, Vite 7, Tailwind CSS v4, React Router 7, Ant Design 5, Lucide & React Icons.
- **Backend**: Express 5, TypeScript (`tsx`), Drizzle ORM (`pg`), PostgreSQL, `multer`, `nodemailer`, `zod`.
- **Auth**: Firebase Auth + server-side RBAC middleware (`backend/middleware/auth.ts`).
- **Development Fallback**: In-memory repositories mirror Drizzle schemas strictly for local dev when PostgreSQL is unavailable.

## Core Modules
- `shared/formEngine/`: Pure canonical types, 7-division registry, deterministic AND/OR condition evaluator, calculator, validator, and versioned form definitions.
- `shared/serviceCardConfig.ts`: Card themes, presets, effects, 3D icons, and Zod validation.
- `backend/db/schema.ts`: 100+ relational tables plus additive `departments`, `form_definitions`, and `form_versions` tables.
- `backend/routes/v1ServiceCentreRoutes.ts`: Service discovery, form schema serving, request lifecycle, bookings, estimates, payments, claims, card designer, and SMTP preview endpoints.
- `backend/services/serviceRequestEmails.ts`: Escaped responsive HTML emails dispatched via server-side SMTP env vars (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`/`EMAIL_FROM`, `COMPANY_NOTIFICATION_EMAIL`/`CONTACT_RECEIVER_EMAIL`).

## Security & Reliability Boundaries
- Secrets live strictly in server environment variables.
- Form validation runs identically on client and server via `shared/formEngine/evaluator.ts`.
- Customer APIs strip internal staff notes and enforce owner/company/role access boundaries.
- Historical requests pin to their submitted `form_version_id` so admin edits never corrupt past records.
