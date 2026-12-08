# Wellspring-Medix API

Node.js + TypeScript API for the web app and mobile app. Fastify, Zod validation,
Drizzle ORM on PostgreSQL. In development it runs on an embedded PGlite database, so
there is nothing to install.

## Run locally

```powershell
npm install
npm run db:seed   # catalogue, staff accounts, a week of consult slots
npm run dev       # http://localhost:3001
```

Sign in with a one-time code. In development the code is printed in the server log
instead of being sent: look for `[dev] sign-in code for …`. Seeded staff accounts are
`admin@wellspring.local` and `pharmacist@wellspring.local`.

Copy `.env.example` to `.env` to change any settings.

| Script | What it does |
|---|---|
| `npm run dev` | Start with reload on change |
| `npm test` | Integration tests (in-memory database) |
| `npm run typecheck` | Type-check src, scripts and tests |
| `npm run build` / `npm start` | Compile to `dist/` and run it |
| `npm run db:generate` | Create a migration after editing `src/models/*.model.ts` |
| `npm run db:migrate` | Apply migrations (also runs automatically on boot) |
| `npm run db:seed` | Development data (refuses to run in production) |

## Project layout

```
src/
  routes/       URL → controller mapping, one file per area (+ index.ts mounts them)
  controller/   Request handlers: validate input, check roles, call models, shape responses
  models/       Drizzle tables per domain, plus that domain's queries and rules
  interfaces/   Shared TypeScript types and response shapes (DTOs)
  middleware/   Auth: bearer-token sessions, requireUser / requireRole
  config/       Environment (env.ts) and database connection (database.ts)
  utils/        Errors, crypto, phone/email parsing, file storage, notifier
  app.ts        Builds the Fastify app (plugins, error handler, routes)
  index.ts      Server entry point
drizzle/        Generated SQL migrations (commit these)
scripts/        migrate and seed
test/           node:test integration tests
```

## Endpoints

All responses are JSON. Errors look like `{ "error": { "code", "message", "details?" } }`.
Send `Authorization: Bearer <token>` for anything marked *auth*.

| Method & path | Access | Purpose |
|---|---|---|
| `GET /health` | public | Liveness check |
| `POST /auth/otp/request` | public | `{ email }` or `{ phone }` → send a 6-digit code |
| `POST /auth/otp/verify` | public | `{ email \| phone, code, firstName?, lastName?, referralCode? }` → `{ token, user }` |
| `DELETE /auth/session` | auth | Sign out |
| `GET /me` · `PATCH /me` | auth | Profile |
| `GET /me/summary` | auth | Dashboard: active prescription, next consult, points |
| `GET /catalog/categories` | public | Categories |
| `GET /catalog/products?category=&q=` | public | Active products (`priceKobo`; ₦1 = 100 kobo) |
| `GET /catalog/products/:sku` | public | One product |
| `POST /prescriptions` | auth | Multipart upload: `file` + `patientName`, `contactPhone`, `fulfilment`, `notes?`, `consent=true` |
| `GET /prescriptions` · `GET /prescriptions/:id` | auth (owner) | Status, with `trackerStep` 0–3 |
| `GET /prescriptions/:id/file` | owner or staff | The uploaded image/PDF |
| `POST /prescriptions/:id/cancel` | owner | Withdraw before review |
| `GET /consults/slots?type=&from=&days=` | public | Open consult slots |
| `POST /consults/bookings` · `GET /consults/bookings` | auth | Book `{ slotId }` / list mine |
| `POST /consults/bookings/:id/cancel` | owner | Cancel and free the slot |
| `GET /rewards` · `POST /rewards/redeem` | auth | Balance, tiers, referral code / redeem `{ tierPoints }` |
| `GET /admin/prescriptions?status=` | pharmacist, admin | Review queue |
| `POST /admin/prescriptions/:id/review` | pharmacist, admin | `{ decision: approve \| reject, note }` |
| `POST /admin/prescriptions/:id/status` | pharmacist, admin | `reviewing → … → dispensed → delivered` |
| `POST /admin/products` · `PATCH /admin/products/:sku` | pharmacist, admin | Manage the catalogue |
| `POST /admin/consult-slots` | pharmacist, provider, admin | Publish availability |
| `PATCH /admin/users/:id/role` | admin | Change a user's role |

## Security notes

- One-time codes are hashed with a server secret, expire after 10 minutes, lock after
  5 wrong tries, and are limited to 5 requests an hour per email or phone.
- Session tokens are random and only their SHA-256 is stored.
- Uploads are identified by their bytes (JPG, PNG, HEIC, PDF only; 10 MB max),
  never by the file name or the type the client claims.
- Patients only ever see their own records; anything else returns 404.
- Sign-ins, uploads, reviews, status changes, bookings, redemptions and role changes
  are written to `audit_logs`.

## Not built yet

- **Real SMS and email delivery.** Codes are printed to the log in development, and
  sign-in refuses to run in production until a provider is configured
  (`src/interfaces/notifier.interface.ts`).
- **Orders, checkout and payments** (Paystack primary, Stripe fallback), and delivery dispatch.
- **Medication adherence:** refills, reminders and doses.
- **Video rooms for consults.** Booking works; the joining link does not exist yet.
- **Per-IP rate limiting.** Limits are per email or phone only.
- **S3-compatible file storage.** Files are on local disk for now.
