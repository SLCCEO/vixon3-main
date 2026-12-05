import { getCalendarManagerAccess } from '../../lib/realtime-access.js';
import { isCalendarEventId, normalizeCalendarEvent } from '../../lib/calendar-events.js';
import { requireVexNodeAccess } from '../../lib/vex-node-access.js';

const respondWithError = (response, status, error) => response.status(status).json({ error });

const parseBody = (body) => {
  if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  if (typeof body !== 'string') return null;
  try {
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const getSupabaseConfig = () => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    return { url: new URL(SUPABASE_URL), key: SUPABASE_SERVICE_ROLE_KEY };
  } catch {
    return null;
  }
};

const supabaseRequest = (url, key, options = {}) => fetch(url, {
  ...options,
  headers: {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...(options.headers || {}),
  },
  signal: AbortSignal.timeout(5000),
});

const verifyManager = async (request, response) => {
  const access = await requireVexNodeAccess(request, response, { allowCalendarManagerRole: true });
  if (!access) return null;

  let managerAccess;
  try {
    managerAccess = getCalendarManagerAccess(
      access.session.userId,
      access.membership.calendarManagerAuthorized,
    );
  } catch (error) {
    console.error('VEX-NODE calendar manager allowlist is invalid:', error);
    respondWithError(response, 503, 'Calendar manager access is misconfigured');
    return null;
  }
  if (!managerAccess.configured) {
    respondWithError(response, 503, 'Calendar manager access is not configured');
    return null;
  }
  if (!managerAccess.allowed) {
    respondWithError(response, 403, 'Calendar manager access is required');
    return null;
  }
  if (
    request.method !== 'GET' &&
    request.headers.origin !== new URL(access.config.redirectUri).origin
  ) {
    respondWithError(response, 403, 'Invalid request origin');
    return null;
  }
  return access;
};

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return respondWithError(response, 405, 'Method not allowed');
  }

  const access = await verifyManager(request, response);
  if (!access) return;

  const supabase = getSupabaseConfig();
  if (!supabase) return respondWithError(response, 503, 'Calendar storage is not configured');

  const url = new URL('/rest/v1/calendar_events', supabase.url);
  const eventId = request.query?.id;
  if (request.method === 'GET') {
    url.search = new URLSearchParams({
      select: 'id,title,description,category,starts_at,ends_at,timezone,location,event_url,is_published,created_by_name,created_at,updated_at',
      order: 'starts_at.asc',
      limit: '250',
    }).toString();
  } else if (request.method === 'POST') {
    const event = parseBody(request.body);
    let normalized;
    try {
      normalized = normalizeCalendarEvent(event);
    } catch (error) {
      return respondWithError(response, 400, error.message);
    }
    try {
      const result = await supabaseRequest(url, supabase.key, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          ...normalized,
          created_by: access.session.userId,
          created_by_name: access.session.username,
          updated_by: access.session.userId,
          updated_by_name: access.session.username,
        }),
      });
      if (!result.ok) {
        console.error('Calendar event creation failed:', result.status);
        return respondWithError(response, 502, 'Unable to create calendar event');
      }
      const rows = await result.json();
      if (!Array.isArray(rows) || !rows[0]) {
        return respondWithError(response, 502, 'Calendar storage did not return the created event');
      }
      return response.status(201).json({ event: rows[0] });
    } catch (error) {
      console.error('Calendar event creation request failed:', error);
      return respondWithError(response, 502, 'Unable to create calendar event');
    }
  } else {
    if (!isCalendarEventId(eventId)) return respondWithError(response, 400, 'A valid event id is required');
    url.search = new URLSearchParams({ id: `eq.${eventId}` }).toString();

    if (request.method === 'PATCH') {
      let normalized;
      try {
        normalized = normalizeCalendarEvent(parseBody(request.body));
      } catch (error) {
        return respondWithError(response, 400, error.message);
      }
      try {
        const result = await supabaseRequest(url, supabase.key, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify({
            ...normalized,
            updated_by: access.session.userId,
            updated_by_name: access.session.username,
            updated_at: new Date().toISOString(),
          }),
        });
        if (!result.ok) {
          console.error('Calendar event update failed:', result.status);
          return respondWithError(response, 502, 'Unable to update calendar event');
        }
        const rows = await result.json();
        if (!Array.isArray(rows) || !rows[0]) return respondWithError(response, 404, 'Calendar event not found');
        return response.status(200).json({ event: rows[0] });
      } catch (error) {
        console.error('Calendar event update request failed:', error);
        return respondWithError(response, 502, 'Unable to update calendar event');
      }
    }

    try {
      const result = await supabaseRequest(url, supabase.key, {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' },
      });
      if (!result.ok) {
        console.error('Calendar event deletion failed:', result.status);
        return respondWithError(response, 502, 'Unable to delete calendar event');
      }
      const rows = await result.json();
      if (!Array.isArray(rows) || !rows[0]) return respondWithError(response, 404, 'Calendar event not found');
      return response.status(200).json({ deleted: rows[0].id });
    } catch (error) {
      console.error('Calendar event deletion request failed:', error);
      return respondWithError(response, 502, 'Unable to delete calendar event');
    }
  }

  try {
    const result = await supabaseRequest(url, supabase.key);
    if (!result.ok) {
      console.error('VEX-NODE calendar lookup failed:', result.status);
      return respondWithError(response, 502, 'Unable to load calendar events');
    }
    const events = await result.json();
    if (!Array.isArray(events)) return respondWithError(response, 502, 'Calendar response was invalid');
    return response.status(200).json({
      events,
      user: { id: access.session.userId, username: access.session.username },
    });
  } catch (error) {
    console.error('VEX-NODE calendar request failed:', error);
    return respondWithError(response, 502, 'Unable to load calendar events');
  }
}
