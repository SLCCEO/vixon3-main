const respondWithError = (response, status, error) => response.status(status).json({ error });

const getSupabaseConfig = () => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    return { url: new URL(SUPABASE_URL), key: SUPABASE_SERVICE_ROLE_KEY };
  } catch {
    return null;
  }
};

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return respondWithError(response, 405, 'Method not allowed');
  }

  const supabase = getSupabaseConfig();
  if (!supabase) return respondWithError(response, 503, 'Calendar storage is not configured');

  const url = new URL('/rest/v1/calendar_events', supabase.url);
  url.search = new URLSearchParams({
    select: 'id,title,description,category,starts_at,ends_at,timezone,location,event_url',
    is_published: 'eq.true',
    ends_at: `gte.${new Date().toISOString()}`,
    order: 'starts_at.asc',
    limit: '100',
  }).toString();

  try {
    const result = await fetch(url, {
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) {
      console.error('Public calendar lookup failed:', result.status);
      return respondWithError(response, 502, 'Unable to load calendar events');
    }
    const events = await result.json();
    if (!Array.isArray(events)) return respondWithError(response, 502, 'Calendar response was invalid');
    return response.status(200).json({ events, serverTime: new Date().toISOString() });
  } catch (error) {
    console.error('Public calendar request failed:', error);
    return respondWithError(response, 502, 'Unable to load calendar events');
  }
}
