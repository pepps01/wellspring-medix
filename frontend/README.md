# Wellspring-Medix web app

Next.js site and patient portal (Gentle Bloom design). It reads and writes everything
through the API in `../backend`.

## Run locally

Start the API first (see `../backend/README.md`), then:

```powershell
npm install
npm run dev   # http://localhost:3000
```

Copy `.env.example` to `.env.local` if the API is not on `http://127.0.0.1:3001`.
`npm run build` also needs the API running, because the shop pages are prerendered
from the live catalogue.

Sign in at `/signin` with any email address or phone number. In development the
one-time code is printed in the API's log.

## How it talks to the API

- Only server code calls the API (`src/lib/api.ts`), so `API_URL` is never sent to browsers.
- After sign-in the session token is kept in an httpOnly cookie (`wm_session`). Browser
  JavaScript cannot read it (`src/lib/session.ts`).
- Changes (sign-in, uploads, bookings, redeeming) are Server Actions in `src/actions/`.
  Next.js rejects them when they come from another site.
- The catalogue is cached on the server for an hour (`src/lib/catalog.ts`). Consult
  times and everything in the account are loaded fresh on each request.

| Folder | What's in it |
|---|---|
| `src/app/` | Pages: home, shop, prescriptions, consult, rewards, account, signin |
| `src/actions/` | Server Actions that call the API |
| `src/components/` | UI, grouped by area |
| `src/lib/` | API client, session, catalogue reads, types, formatting, fixed copy |

## Not connected yet

- **Checkout:** the cart is saved in the browser only, and checkout waits on the orders and payments API.
- **Medication reminders:** the account page shows a placeholder until the adherence API exists.
