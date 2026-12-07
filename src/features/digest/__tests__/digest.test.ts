import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { buildDigest, digestFireTimes, digestWindow } from '../digest';

const sub = makeSubscription;
// Monday, June 15, 2026, 10:00.
const NOW = new Date(localDate(2026, 6, 15, 10));
const SUNDAY_6PM = { weekday: 0, hour: 18, minute: 0 };
const iso = (d: Date) =>
  `${paymentDay(d)} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

describe('digestFireTimes', () => {
  it('schedules the next four weeks at the chosen local time', () => {
    expect(digestFireTimes(SUNDAY_6PM, NOW).map(iso)).toEqual([
      '2026-06-21 18:00',
      '2026-06-28 18:00',
      '2026-07-05 18:00',
      '2026-07-12 18:00',
    ]);
  });
  it('uses today if the time is still ahead, next week if it has passed', () => {
    expect(iso(digestFireTimes({ weekday: 1, hour: 18, minute: 30 }, NOW)[0])).toBe(
      '2026-06-15 18:30'
    );
    expect(iso(digestFireTimes({ weekday: 1, hour: 8, minute: 0 }, NOW)[0])).toBe(
      '2026-06-22 8:00'
    );
  });
  it('keeps the local time across a daylight-saving change', () => {
    // US clocks spring forward on Sunday, March 8, 2026.
    const times = digestFireTimes(SUNDAY_6PM, new Date(localDate(2026, 3, 2, 9)));
    expect(times.map(iso)).toEqual([
      '2026-03-08 18:00',
      '2026-03-15 18:00',
      '2026-03-22 18:00',
      '2026-03-29 18:00',
    ]);
  });
});

describe('digestWindow', () => {
  it('starts on the day for a morning digest and the next day otherwise', () => {
    const morning = digestWindow(new Date(localDate(2026, 6, 22, 8)));
    expect([paymentDay(morning.from), paymentDay(morning.to)]).toEqual([
      '2026-06-22',
      '2026-06-28',
    ]);
    const evening = digestWindow(new Date(localDate(2026, 6, 21, 18)));
    expect([paymentDay(evening.from), paymentDay(evening.to)]).toEqual([
      '2026-06-22',
      '2026-06-28',
    ]);
  });
});

describe('buildDigest', () => {
  const fireAt = new Date(localDate(2026, 6, 21, 18)); // covers Mon Jun 22 – Sun Jun 28
  const build = (subs: ReturnType<typeof sub>[], hidden = false, currency = 'USD') =>
    buildDigest(subs, fireAt, currency, { hidden, now: NOW });

  it('lists the charges in date order with the count and total', () => {
    const digest = build([
      sub({ id: 's', serviceName: 'Spotify', amount: 10.99, startDate: localDate(2026, 1, 25) }),
      sub({ id: 'n', serviceName: 'Netflix', amount: 15.49, startDate: localDate(2026, 1, 23) }),
      sub({ id: 'x', serviceName: 'Later', amount: 5, startDate: localDate(2026, 1, 30) }),
    ]);
    expect(digest).toEqual({
      title: 'This week: 2 charges · $26.48',
      body: 'Netflix Tue $15.49 · Spotify Thu $10.99',
      count: 2,
      total: 26.48,
      firstDay: '2026-06-23',
    });
  });

  it('totals your share of split costs and names the full bill beside it', () => {
    const digest = build([
      sub({
        id: 's',
        serviceName: 'Spotify',
        amount: 20,
        startDate: localDate(2026, 1, 25),
        split: { people: 4, myPercent: null },
      }),
    ]);
    expect(digest).toMatchObject({
      title: 'This week: 1 charge · $5.00',
      body: 'Spotify Thu $20.00 (your share $5.00)',
      total: 5,
    });
  });

  it('collapses a long list after four charges', () => {
    const many = ['A', 'B', 'C', 'D', 'E', 'F'].map((name, i) =>
      sub({ id: name, serviceName: name, amount: 1, startDate: localDate(2026, 1, 22 + i) })
    );
    const digest = build(many)!;
    expect(digest.count).toBe(6);
    expect(digest.title).toBe('This week: 6 charges · $6.00');
    expect(digest.body).toBe('A Mon $1.00 · B Tue $1.00 · C Wed $1.00 · D Thu $1.00 · +2 more');
  });

  it('marks a trial ending and lists a weekly charge once', () => {
    const digest = build([
      sub({
        id: 'd',
        serviceName: 'Disney+',
        amount: 13.99,
        startDate: localDate(2026, 6, 26),
        trialEndsAt: localDate(2026, 6, 26),
        trialStartedAt: localDate(2026, 6, 19),
      }),
      sub({
        id: 'b',
        serviceName: 'Babysitter',
        amount: 20,
        billingCycle: 'Weekly',
        startDate: localDate(2026, 6, 22),
        billingDay: 1,
      }),
    ])!;
    expect(digest.body).toBe('Babysitter Mon $20.00 · Disney+ Fri $13.99 (trial ends)');
  });

  it('skips quiet weeks, paused subscriptions and charges already logged', () => {
    expect(build([sub({ startDate: localDate(2026, 1, 30) })])).toBeNull();
    expect(build([sub({ status: 'Paused', startDate: localDate(2026, 1, 23) })])).toBeNull();
    expect(
      build([
        sub({
          startDate: localDate(2026, 1, 23),
          paymentLogs: { '2026-06-23': { status: 'skipped', recordedAt: 1 } },
        }),
      ])
    ).toBeNull();
  });

  it('converts the total and marks it when currencies differ', () => {
    const digest = build([
      sub({ currency: 'EUR', amount: 10, startDate: localDate(2026, 1, 23) }),
    ])!;
    expect(digest.title).toMatch(/^This week: 1 charge · ≈ \$/);
    expect(digest.body).toBe('Netflix Tue €10.00');
  });

  it('hides names and amounts for the lock screen', () => {
    expect(
      build(
        [
          sub({ startDate: localDate(2026, 1, 23) }),
          sub({ id: 'b', startDate: localDate(2026, 1, 24) }),
        ],
        true
      )
    ).toMatchObject({
      title: 'Your week ahead',
      body: '2 charges due this week. Open Recurr to see them.',
    });
  });
});
