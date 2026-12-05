const categories = new Set(['stream', 'community', 'studio', 'announcement', 'other']);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isCalendarEventId = (value) => typeof value === 'string' && uuidPattern.test(value);

const optionalText = (value, field, maxLength) => {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    throw new TypeError(`${field} must be ${maxLength} characters or fewer.`);
  }
  return value.trim() || null;
};

const normalizeDate = (value, field) => {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(`${field} must be a valid ISO 8601 date and time.`);
  }
  return new Date(value).toISOString();
};

const normalizeTimezone = (value) => {
  if (typeof value !== 'string' || value.length > 100) {
    throw new TypeError('timezone must be a valid IANA timezone.');
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
  } catch {
    throw new TypeError('timezone must be a valid IANA timezone.');
  }
  return value;
};

const normalizeUrl = (value) => {
  const text = optionalText(value, 'event_url', 2048);
  if (!text) return null;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new TypeError('event_url must be a valid HTTPS URL.');
  }
  if (url.protocol !== 'https:') throw new TypeError('event_url must be a valid HTTPS URL.');
  return url.toString();
};

export const normalizeCalendarEvent = (input) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Event details must be an object.');
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 160) {
    throw new TypeError('title must be between 1 and 160 characters.');
  }
  if (!categories.has(input.category)) {
    throw new TypeError('category must be stream, community, studio, announcement, or other.');
  }
  if (typeof input.is_published !== 'boolean') {
    throw new TypeError('is_published must be true or false.');
  }

  const startsAt = normalizeDate(input.starts_at, 'starts_at');
  const endsAt = normalizeDate(input.ends_at, 'ends_at');
  if (Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new TypeError('ends_at must be later than starts_at.');
  }

  return {
    title,
    description: optionalText(input.description, 'description', 2000),
    category: input.category,
    starts_at: startsAt,
    ends_at: endsAt,
    timezone: normalizeTimezone(input.timezone),
    location: optionalText(input.location, 'location', 200),
    event_url: normalizeUrl(input.event_url),
    is_published: input.is_published,
  };
};
