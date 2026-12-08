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
