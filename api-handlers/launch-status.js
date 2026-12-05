export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.setHeader('CDN-Cache-Control', 'no-store');

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const launchAt = process.env.WEBSITE_LAUNCH_AT || '2027-01-01T08:00:00Z';
  const timezone = process.env.WEBSITE_TIMEZONE || 'America/Los_Angeles';
  const maintenance = String(process.env.WEBSITE_MAINTENANCE_MODE || 'false').toLowerCase() === 'true';
  const now = new Date();
  const launchDate = new Date(launchAt);
  const launched = !maintenance && !Number.isNaN(launchDate.getTime()) && now.getTime() >= launchDate.getTime();

  return response.status(200).json({
    mode: maintenance ? 'maintenance' : launched ? 'launched' : 'prelaunch',
    launched,
    maintenance,
    serverTime: now.toISOString(),
    launchAt: launchDate.toISOString(),
    timezone,
  });
}
