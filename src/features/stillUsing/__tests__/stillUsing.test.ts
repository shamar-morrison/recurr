import AsyncStorage from '@react-native-async-storage/async-storage';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import {
  dueCheckIns,
  loadAnswers,
  pruneAnswers,
  saveAnswers,
  type StillUsingAnswers,
} from '../stillUsing';

// Monday, June 15, 2026, 10:00. Monthly on the 20th: next charge Sat, Jun 20.
const NOW = new Date(localDate(2026, 6, 15, 10));
const daysAgo = (n: number) => NOW.getTime() - n * 24 * 60 * 60 * 1000;
const monthly = (over = {}) =>
  makeSubscription({
    id: 'm',
    serviceName: 'Netflix',
    startDate: localDate(2025, 1, 20),
    createdAt: localDate(2025, 1, 20),
    ...over,
  });
const due = (subs: ReturnType<typeof monthly>[], answers: StillUsingAnswers = {}) =>
  dueCheckIns(subs, answers, NOW).map((c) => `${c.sub.id}:${c.reason}`);

describe('which subscriptions are asked about', () => {
  it('asks about a monthly plan not confirmed in 90 days, with a charge within a week', () => {
    const [check] = dueCheckIns([monthly()], {}, NOW);
    expect(check.reason).toBe('checkin');
    expect(check.charge.day).toBe('2026-06-20');
  });

  it('waits until the next charge is a week away', () => {
    expect(due([monthly({ startDate: localDate(2025, 1, 25) })])).toEqual([]);
  });

  it('stays quiet for 90 days after "keep", counting a new one from when it was added', () => {
    expect(due([monthly()], { m: { answer: 'keep', at: daysAgo(30) } })).toEqual([]);
    expect(due([monthly()], { m: { answer: 'keep', at: daysAgo(100) } })).toEqual(['m:checkin']);
    expect(due([monthly({ createdAt: daysAgo(40) })])).toEqual([]);
  });

  it('asks again 3 days after "later", and 7 days after "not anymore"', () => {
    expect(due([monthly()], { m: { answer: 'later', at: daysAgo(2) } })).toEqual([]);
    expect(due([monthly()], { m: { answer: 'later', at: daysAgo(4) } })).toEqual(['m:checkin']);
    expect(due([monthly()], { m: { answer: 'no', at: daysAgo(5) } })).toEqual([]);
    expect(due([monthly()], { m: { answer: 'no', at: daysAgo(8) } })).toEqual(['m:checkin']);
  });

  it('never asks about paused, cancelled, ended or one-time subscriptions', () => {
    expect(
      due([
        monthly({ id: 'p', status: 'Paused' }),
        monthly({ id: 'a', status: 'Archived' }),
        monthly({ id: 'c', cancelledAt: daysAgo(1), endDate: localDate(2026, 6, 19) }),
        monthly({ id: 'e', endDate: localDate(2026, 6, 1) }),
        monthly({ id: 'o', billingCycle: 'One-Time', startDate: localDate(2026, 6, 18) }),
      ])
    ).toEqual([]);
  });

  it('skips a charge already logged as skipped', () => {
    expect(
      due([monthly({ paymentLogs: { '2026-06-20': { status: 'skipped', recordedAt: 1 } } })])
    ).toEqual([]);
  });

  it('asks before every yearly renewal, once per renewal, after a 30-day grace', () => {
    const yearly = monthly({ id: 'y', billingCycle: 'Yearly', startDate: localDate(2025, 6, 20) });
    expect(due([yearly])).toEqual(['y:renewal']);
    // "Keep" during this renewal's week answers it; last year's doesn't.
    expect(due([yearly], { y: { answer: 'keep', at: daysAgo(1) } })).toEqual([]);
    expect(due([yearly], { y: { answer: 'keep', at: daysAgo(300) } })).toEqual(['y:renewal']);
    expect(due([{ ...yearly, createdAt: daysAgo(10) }])).toEqual([]);
  });

  it('asks before a free trial turns paid, even when just added', () => {
    const trial = monthly({
      id: 't',
      startDate: localDate(2026, 6, 18),
      trialEndsAt: localDate(2026, 6, 18),
      trialStartedAt: localDate(2026, 6, 11),
      createdAt: localDate(2026, 6, 11),
    });
    expect(due([trial])).toEqual(['t:trial']);
    // A "keep" from before the trial began doesn't count.
    expect(due([trial], { t: { answer: 'keep', at: localDate(2026, 5, 1) } })).toEqual(['t:trial']);
    expect(due([trial], { t: { answer: 'keep', at: localDate(2026, 6, 12) } })).toEqual([]);
  });

  it('keeps an answer given before an offline-created subscription synced', () => {
    const synced = monthly({ id: 'synced_local_1', localOriginId: 'local_1' });
    const answers: StillUsingAnswers = { local_1: { answer: 'keep', at: daysAgo(5) } };
    expect(due([synced], answers)).toEqual([]);
    expect(pruneAnswers(answers, [synced])).toEqual(answers);
  });

  it('puts trials first, then the soonest charge', () => {
    const later = monthly({ id: 'later', startDate: localDate(2025, 1, 21) });
    const sooner = monthly({ id: 'sooner', startDate: localDate(2025, 1, 17) });
    const trial = monthly({
      id: 'trial',
      startDate: localDate(2026, 6, 22),
      trialEndsAt: localDate(2026, 6, 22),
      createdAt: daysAgo(5),
    });
    expect(due([later, trial, sooner])).toEqual(['trial:trial', 'sooner:checkin', 'later:checkin']);
  });
});

describe('answers', () => {
  beforeEach(() => AsyncStorage.clear());

  it('are kept per account and read defensively', async () => {
    await saveAnswers('u1', { m: { answer: 'keep', at: 5 } });
    expect(await loadAnswers('u1')).toEqual({ m: { answer: 'keep', at: 5 } });
    expect(await loadAnswers('u2')).toEqual({});
    await AsyncStorage.setItem(
      'stillUsing:answers:v1:u3',
      JSON.stringify({ a: { answer: 'maybe', at: 1 }, b: { answer: 'no' }, c: null })
    );
    expect(await loadAnswers('u3')).toEqual({});
    await AsyncStorage.setItem('stillUsing:answers:v1:u4', '{not json');
    expect(await loadAnswers('u4')).toEqual({});
  });

  it('drop subscriptions that no longer exist', () => {
    expect(
      pruneAnswers({ m: { answer: 'keep', at: 1 }, gone: { answer: 'no', at: 1 } }, [monthly()])
    ).toEqual({ m: { answer: 'keep', at: 1 } });
  });
});
