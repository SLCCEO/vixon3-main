# Vexon Studios static site and API

This project replaces the old React frontend while retaining its server-side API handlers. Deploy this directory as the Vercel project root so the countdown, `/new-site/` pages, and `/api/*` routes share one origin.

Vercel rewrites `/api/:route*` to the shared `api/router.js` function. Add new endpoints to `api-handlers/router.js`; do not create another function under `api/`, so the deployment continues using one API function. The launch endpoint is `/api/launch/status` and is registered in the same router.

## Vercel configuration

Set the project root to this directory and use the **Other** framework preset with no build command or output directory. Vercel serves the static HTML and assets from the project root and installs the Node dependency declared in `package.json`.

Configure environment variables in the Vercel project settings, not in source files. At minimum, set:

```text
WEBSITE_LAUNCH_AT=2027-01-01T08:00:00Z
WEBSITE_TIMEZONE=America/Los_Angeles
WEBSITE_MAINTENANCE_MODE=false
```

The existing API integrations also require their respective server-side settings, including Discord OAuth and role IDs, `VEX_NODE_CALENDAR_MANAGER_ROLE_IDS` (comma-separated Discord role IDs for calendar managers), `VEX_NODE_PLANNER_USER_IDS` (comma-separated Discord user IDs for planner access), `VEX_NODE_SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and any Twitch, Patreon, social-statistics, telemetry, or Gemini credentials for features that will remain enabled. Do not prefix secrets with `VITE_`.

Set `VEX_NODE_DISCORD_REDIRECT_URI` to the deployed origin's `/api/vex-node/callback` URL and register the same callback URL in Discord. Apply all SQL migrations in `supabase/migrations/` to the Supabase project; this includes the calendar-events migration.

After deployment, verify `/api/launch/status` returns JSON and `/new-site/index.html` loads. The countdown page checks the server launch status and automatically redirects once the configured launch time is reached and maintenance mode is off.
