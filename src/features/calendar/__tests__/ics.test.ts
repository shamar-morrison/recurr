import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { buildIcs, escapeText, foldLine } from '../ics';

const NOW = new Date(localDate(2026, 6, 15, 10));
const utf8 = (s: string) => Buffer.byteLength(s, 'utf8');
/** Unfold (RFC 5545 §3.1) and split into content lines. */
const unfold = (ics: string) => ics.replace(/\r\n /g, '').split('\r\n').slice(0, -1);
const events = (ics: string) =>
  unfold(ics)
    .join('\n')
    .split('BEGIN:VEVENT\n')
    .slice(1)
    .map((e) =>
      Object.fromEntries(e.split('\n').map((l) => [l.split(':')[0], l.slice(l.indexOf(':') + 1)]))
    );

it('escapes text and folds long lines without splitting characters', () => {
  expect(escapeText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  const line = `SUMMARY:${'é🎬'.repeat(40)}`;
  const folded = foldLine(line);
  for (const part of folded.split('\r\n')) expect(utf8(part)).toBeLessThanOrEqual(75);
  expect(folded.replace(/\r\n /g, '')).toBe(line);
  expect(folded).not.toMatch(/�/);
  expect(foldLine('short')).toBe('short');
});

it('writes a valid calendar with CRLF line endings and folded lines', () => {
  const ics = buildIcs([makeSubscription({ serviceName: 'A, B; C'.repeat(10) })], NOW);
  expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  for (const line of ics.split('\r\n')) expect(utf8(line)).toBeLessThanOrEqual(75);
});

it('exports the next 12 months of charges as all-day events, today included', () => {
  const sub = makeSubscription({ amount: 15.49, startDate: localDate(2026, 1, 15) });
  const list = events(buildIcs([sub], NOW));
  expect(list.map((e) => e['DTSTART;VALUE=DATE'])).toEqual([
    '20260615',
    '20260715',
    '20260815',
    '20260915',
    '20261015',
    '20261115',
    '20261215',
    '20270115',
    '20270215',
    '20270315',
    '20270415',
    '20270515',
  ]);
  expect(list[0]).toMatchObject({
    'DTEND;VALUE=DATE': '20260616',
    SUMMARY: 'Netflix · $15.49',
    UID: 'sub-1-20260615@recurr',
    DTSTAMP: NOW.toISOString().replace(/[-:]|\.\d{3}/g, ''),
    TRANSP: 'TRANSPARENT',
    CATEGORIES: 'Streaming',
  });
  expect(list[0].DESCRIPTION).toBe(
    'Monthly charge.\\nExported from Recurr. After changing subscriptions\\, export again and delete events that no longer apply.'
  );
});

it('keeps month-end dates, ends all-day events across the year boundary', () => {
  const sub = makeSubscription({ startDate: localDate(2026, 1, 31) });
  const list = events(buildIcs([sub], NOW));
  expect(list.slice(0, 2).map((e) => e['DTSTART;VALUE=DATE'])).toEqual(['20260630', '20260731']);
  const december = list.find((e) => e['DTSTART;VALUE=DATE'] === '20261231')!;
  expect(december['DTEND;VALUE=DATE']).toBe('20270101');
  expect(list.map((e) => e['DTSTART;VALUE=DATE'])).toContain('20270228');
});

it('uses the same UIDs on a later export so calendars can update events', () => {
  const sub = makeSubscription({ startDate: localDate(2026, 1, 15) });
  const uids = (now: Date) => events(buildIcs([sub], now)).map((e) => e.UID);
  const later = uids(new Date(localDate(2026, 6, 20, 9)));
  expect(uids(NOW).slice(1)).toEqual(later.slice(0, -1));
});

it('keeps UIDs when an offline-created subscription syncs', () => {
  const offline = makeSubscription({ id: 'local_a', startDate: localDate(2026, 1, 15) });
  const synced = { ...offline, id: 'synced_local_a', localOriginId: 'local_a' };
  const uids = (sub: typeof offline) => events(buildIcs([sub], NOW)).map((e) => e.UID);
  expect(uids(synced)).toEqual(uids(offline));
  expect(uids(offline)[0]).toBe('local_a-20260615@recurr');
});

it('leaves out settled, past, paused and ended charges and marks the trial end', () => {
  const subs = [
    makeSubscription({
      id: 'logged',
      startDate: localDate(2026, 1, 15),
      paymentLogs: { '2026-06-15': { status: 'skipped', recordedAt: 1 } },
    }),
    makeSubscription({ id: 'paused', status: 'Paused' }),
    makeSubscription({
      id: 'ended',
      startDate: localDate(2026, 1, 20),
      endDate: localDate(2026, 8, 19),
    }),
    makeSubscription({
      id: 'trial',
      startDate: localDate(2026, 7, 1),
      trialEndsAt: localDate(2026, 7, 1),
      trialStartedAt: localDate(2026, 6, 1),
    }),
  ];
  const list = events(buildIcs(subs, NOW));
  const days = (id: string) =>
    list.filter((e) => e.UID.startsWith(`${id}-`)).map((e) => e['DTSTART;VALUE=DATE']);
  expect(days('logged')[0]).toBe('20260715');
  expect(days('paused')).toEqual([]);
  expect(days('ended')).toEqual(['20260620', '20260720']);
  const trial = list.find((e) => e.UID === 'trial-20260701@recurr')!;
  expect(trial.DESCRIPTION).toMatch(/^Free trial ends: first charge\./);
});

it('exports an empty calendar when nothing is upcoming', () => {
  expect(buildIcs([], NOW)).toBe(
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Recurr//Subscription charges//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Recurr charges',
      'END:VCALENDAR',
      '',
    ].join('\r\n')
  );
});

it('names the full bill and your share for a split cost', () => {
  const sub = makeSubscription({
    serviceName: 'Spotify',
    amount: 20,
    startDate: localDate(2026, 1, 15),
    split: { people: 2, myPercent: 30 },
  });
  expect(events(buildIcs([sub], NOW))[0].SUMMARY).toBe('Spotify · $20.00 (your share $6.00)');
});
