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
it.each([
  ['local_a', 'csv_local_a'],
  ['csv_local_a', 'local_a'],
])('blocks %s when invalid row %s targets the same document', (validId, invalidId) => {
  const file = {
    ...parsed,
    rows: [
      { ...parsed.rows[0], sourceId: validId },
      { ...parsed.rows[0], row: 4, sourceId: 'other', sub: { ...sub, serviceName: 'Other plan' } },
    ],
    errors: [{ row: 3, sourceId: invalidId, message: 'Invalid amount' }],
  };
  expect(previewBackup(file, [], []).map((r) => r.verdict)).toEqual(['conflict', 'new']);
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

it('does not pick a winner when a restored alias points to a different subscription', () => {
  const promoted = { ...parsed.rows[0], sub: { ...sub, localOriginId: 'local_a' } };
  const older = { ...parsed.rows[0], row: 3, sourceId: 'local_a', sub: { ...sub, id: 'local_a' } };
  expect(
    previewBackup({ ...parsed, rows: [promoted, older] }, [], []).map((r) => r.verdict)
  ).toEqual(['conflict', 'conflict']);
  expect(previewBackup({ ...parsed, rows: [promoted] }, [sub, older.sub], [])[0].verdict).toBe(
    'conflict'
  );
});
