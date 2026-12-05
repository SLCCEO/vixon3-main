import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCalendarEvent } from '../lib/calendar-events.js';

const validEvent = {
  title: 'Community stream',
  description: 'A scheduled community stream.',
  category: 'stream',
  starts_at: '2027-01-02T20:00:00.000Z',
  ends_at: '2027-01-02T22:00:00.000Z',
  timezone: 'America/Los_Angeles',
  location: 'Twitch',
  event_url: 'https://twitch.tv/vexoncore',
  is_published: true,
};

test('calendar event normalization trims fields and returns validated values', () => {
  const event = normalizeCalendarEvent({ ...validEvent, title: ' Community stream ' });
  assert.equal(event.title, 'Community stream');
  assert.equal(event.timezone, 'America/Los_Angeles');
  assert.equal(event.event_url, 'https://twitch.tv/vexoncore');
  assert.equal(event.is_published, true);
});

test('calendar events reject invalid time ranges, timezone names, and non-HTTPS links', () => {
  assert.throws(
    () => normalizeCalendarEvent({ ...validEvent, ends_at: validEvent.starts_at }),
    /ends_at must be later/,
  );
  assert.throws(
    () => normalizeCalendarEvent({ ...validEvent, timezone: 'Mars/Olympus' }),
    /valid IANA timezone/,
  );
  assert.throws(
    () => normalizeCalendarEvent({ ...validEvent, event_url: 'http://example.com' }),
    /valid HTTPS URL/,
  );
});
