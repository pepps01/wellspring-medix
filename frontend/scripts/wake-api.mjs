// Runs before `next build` (npm "prebuild"). The build prerenders the catalogue from the
// API, and a free Render service sleeps when idle, so wake it first and wait until it
// answers instead of failing the build on a cold start.
const url = process.env.API_URL?.replace(/\/+$/, "");

if (!url) {
  if (process.env.VERCEL) {
    console.error("API_URL is not set. In Vercel → Project → Settings → Environment Variables, add API_URL = https://<your-api>.onrender.com and redeploy.");
    process.exit(1);
  }
  console.log("wake-api: API_URL not set; assuming a local API at http://127.0.0.1:3001.");
  process.exit(0);
}

const deadline = Date.now() + 3 * 60_000;
for (let attempt = 1; ; attempt++) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(60_000) });
    if (res.ok) {
      console.log(`wake-api: ${url} is up.`);
      break;
    }
    console.log(`wake-api: attempt ${attempt}: ${url}/health returned ${res.status}`);
  } catch (err) {
    console.log(`wake-api: attempt ${attempt}: ${err.cause?.code ?? err.name}`);
  }
  if (Date.now() > deadline) {
    console.error(`wake-api: ${url}/health did not respond within 3 minutes. Check the API is deployed and API_URL is right.`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 5_000));
}
