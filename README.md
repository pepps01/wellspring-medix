# Wellspring

Wellspring uses separate apps for its web frontend, API backend, and mobile client:

- `frontend/` - Next.js with TypeScript (talks to the API; see `frontend/README.md`)
- `backend/` - Node.js with TypeScript (Fastify, Drizzle, PostgreSQL; see `backend/README.md`)
- `mobile/` - Flutter

## Run locally

Start the backend from `backend/`:

```powershell
npm install
npm run db:seed
npm run dev
```

The backend health check is available at `http://localhost:3001/health`.
Set `PORT` to change the backend port. No database install is needed in development.

Start the frontend from `frontend/` while the backend is running:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` and sign in with any email or phone. In development the
code is printed in the backend's log.

Start the mobile app from `mobile/`:

```powershell
flutter run
```

## Deploy (free tiers, demo only)

The API runs on Render, the database on Neon, and the web app on Vercel. This setup is
for a demo with test data only: sign-in codes appear in Render's logs, and uploaded
files are lost when the free server restarts.

1. **Database (Neon):** create a free project and copy its connection string.
   Load the catalogue and staff accounts from your machine:
   ```powershell
   cd backend
   $env:DATABASE_URL = "<neon connection string>"
   npm run db:seed
   ```
2. **API (Render):** New → Blueprint → choose this repo (it reads `render.yaml`).
   Paste the same `DATABASE_URL` when asked. When it's live, check
   `https://<your-service>.onrender.com/health`.
3. **Web app (Vercel):** Add New → Project → import this repo. Set **Root Directory**
   to `frontend` and add the environment variable `API_URL` = your Render URL.
   Open the API's `/health` first: the build reads the catalogue, and a sleeping
   free API takes about a minute to wake.

   The web app retries reads for about 40 seconds while the API wakes, so builds and
   first visits survive a cold start.
4. **Keep the API awake (optional):** in GitHub → Settings → Secrets and variables →
   Actions → Variables, add `API_URL` = your Render URL. The `Keep API awake` workflow
   then pings `/health` every 10 minutes.

If your free database is on Supabase, use its **pooler** connection string (Session
mode): the direct one is IPv6-only and Render can't reach it.

Before real patients use it: connect an SMS/email provider and remove `OTP_DELIVERY=log`,
move uploads to S3-compatible storage, and move off free plans.
