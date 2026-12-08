import type { Subscription } from '@/src/features/subscriptions/types';

import type { DraftItem, OnboardingDraft } from '../draft';
import { draftItemInput, importDraftItems, planDraftImport } from '../importDraft';

const item = (serviceName: string, over: Partial<DraftItem> = {}): DraftItem => ({
  key: serviceName,
  serviceName,
  category: 'Streaming',
  amount: 10,
  billingCycle: 'Monthly',
  nextPayment: '2026-12-20',
  ...over,
});
const sub = (serviceName: string, over: Partial<Subscription> = {}) =>
  ({ id: serviceName, serviceName, status: 'Active', ...over }) as Subscription;
const names = (items: DraftItem[]) => items.map((i) => i.serviceName);

describe('planDraftImport', () => {
  it('adds everything to an empty account', () => {
    const plan = planDraftImport([item('Netflix'), item('Spotify')], [], 5);
    expect(names(plan.add)).toEqual(['Netflix', 'Spotify']);
    expect(plan.duplicates).toEqual([]);
    expect(plan.overLimit).toEqual([]);
  });

  it('skips names the account already tracks, however they’re written', () => {
    const plan = planDraftImport(
      [item('disney plus'), item('Spotify'), item('spotify ')],
      [sub('Disney+')],
      Infinity
    );
    expect(names(plan.add)).toEqual(['Spotify']);
    expect(names(plan.duplicates)).toEqual(['disney plus', 'spotify ']);
  });

  it('ignores archived subscriptions, for names and for the limit', () => {
    const plan = planDraftImport(
      [item('Netflix'), item('Hulu')],
      [
        sub('Netflix', { status: 'Archived' }),
        sub('Max', { status: 'Archived', isArchived: true }),
      ],
      2
    );
    expect(names(plan.add)).toEqual(['Netflix', 'Hulu']);
  });

  it('adds only as many as the plan has room for', () => {
    const plan = planDraftImport(
      [item('A'), item('B'), item('C')],
      [sub('X'), sub('Y'), sub('Z')],
      4
    );
    expect(names(plan.add)).toEqual(['A']);
    expect(names(plan.overLimit)).toEqual(['B', 'C']);
  });
});

describe('draftItemInput', () => {
  it('bills from the next payment, with the account’s reminder', () => {
    const input = draftItemInput(
      item(' Netflix ', { amount: 15.49, billingCycle: 'Yearly' }),
      'EUR',
      'u1',
      3
    );
    expect(input).toMatchObject({
      userId: 'u1',
      serviceName: 'Netflix',
      category: 'Streaming',
      amount: 15.49,
      currency: 'EUR',
      billingCycle: 'Yearly',
      billingDay: 20,
      startDate: new Date(2026, 11, 20).getTime(),
      reminderDays: 3,
      reminderHour: 12,
      status: 'Active',
      isArchived: false,
      split: null,
      priceHistory: [],
    });
    expect(input.id).toBeUndefined();
  });
});

describe('importDraftItems', () => {
  const draft: OnboardingDraft = {
    currency: 'USD',
    items: [item('Netflix'), item('Spotify'), item('Hulu')],
  };
  const deps = (over: Partial<Parameters<typeof importDraftItems>[2]> = {}) => ({
    userId: 'u1',
    reminderDays: 3,
    save: jest.fn(async (input) => sub(input.serviceName)),
    persist: jest.fn(async () => {}),
    clear: jest.fn(async () => {}),
    stillCurrent: () => true,
    ...over,
  });

  it('saves each one and clears the draft', async () => {
    const d = deps();
    const plan = planDraftImport(draft.items, [], 5);
    const result = await importDraftItems(draft, plan, d);
    expect(result.added.map((s) => s.serviceName)).toEqual(['Netflix', 'Spotify', 'Hulu']);
    expect(d.clear).toHaveBeenCalled();
    expect(d.persist).not.toHaveBeenCalled();
  });

  it('keeps only what failed for next time', async () => {
    const d = deps({
      save: jest.fn(async (input) => {
        if (input.serviceName === 'Spotify') throw new Error('offline');
        return sub(input.serviceName);
      }),
    });
    const result = await importDraftItems(draft, planDraftImport(draft.items, [], 5), d);
    expect(names(result.failed)).toEqual(['Spotify']);
    expect(d.persist).toHaveBeenCalledWith({ currency: 'USD', items: [item('Spotify')] });
    expect(d.clear).not.toHaveBeenCalled();
  });

  it('stops writing once the account changes, keeping the rest', async () => {
    let current = true;
    const d = deps({
      save: jest.fn(async (input) => {
        current = false;
        return sub(input.serviceName);
      }),
      stillCurrent: () => current,
    });
    const result = await importDraftItems(draft, planDraftImport(draft.items, [], 5), d);
    expect(d.save).toHaveBeenCalledTimes(1);
    expect(names(result.failed)).toEqual(['Spotify', 'Hulu']);
    expect(d.persist).toHaveBeenCalledWith({
      currency: 'USD',
      items: [item('Spotify'), item('Hulu')],
    });
  });
});
