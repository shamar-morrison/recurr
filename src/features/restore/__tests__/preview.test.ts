import { makeSubscription } from '@/src/test-utils/makeSubscription';
import { previewBackup, remainingSlots } from '../preview';
import type { ParsedBackup } from '../parseBackup';
const sub = makeSubscription({ id: 'id1' });
const parsed: ParsedBackup = {
  rows: [{ row: 2, sourceId: 'id1', sub, legacy: false }],
  errors: [],
  legacy: false,
  needsDateOrder: false,
};
it('compares identities including promoted IDs and preserves conflicting and archived records', () => {
  expect(
    previewBackup(
      parsed,
      [{ ...sub, id: 'cloud', localOriginId: 'id1', notificationId: 'other-device' }],
      []
    )[0].verdict
  ).toBe('identical');
  expect(previewBackup(parsed, [{ ...sub, status: 'Archived' }], [])[0].verdict).toBe('conflict');
  expect(
    remainingSlots(
      [
        { ...sub, status: 'Paused' },
        { ...sub, status: 'Archived' },
      ],
      2
    )
  ).toBe(1);
});
it('blocks all contradictory rows but collapses identical IDs', () => {
  const two = { ...parsed, rows: [...parsed.rows, { ...parsed.rows[0], row: 3 }] };
  expect(previewBackup(two, [], []).map((r) => r.verdict)).toEqual(['new', 'identical']);
  two.rows[1] = { ...two.rows[1], sub: { ...sub, amount: 1 } };
  expect(previewBackup(two, [], []).map((r) => r.verdict)).toEqual(['conflict', 'conflict']);
});
it('allows two legitimate ID-less plans and gives each a repeatable ID', () => {
  const row = { ...parsed.rows[0], sourceId: '', sub: { ...sub, category: 'Imported' } };
  const file = { ...parsed, rows: [row, { ...row, row: 3 }] };
  const before = previewBackup(file, [], [], new Map([['Imported', 'Music']]));
  expect(before.map((r) => r.verdict)).toEqual(['possible duplicate', 'possible duplicate']);
  expect(new Set(before.map((r) => r.sub.id)).size).toBe(2);
  expect(
    previewBackup(
      file,
      before.map((r) => r.sub),
      [],
      new Map([['Imported', 'Music']])
    ).map((r) => r.verdict)
  ).toEqual(['identical', 'identical']);
});
