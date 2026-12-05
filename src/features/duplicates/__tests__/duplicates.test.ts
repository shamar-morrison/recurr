import AsyncStorage from '@react-native-async-storage/async-storage';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { parseBackup } from '@/src/features/restore/parseBackup';
import { previewBackup } from '@/src/features/restore/preview';
import { generateCSV } from '@/src/features/export/exportService';
import {
  duplicateGroups,
  findMatches,
  isCurrent,
  matchesSearch,
  KEPT_BOTH_KEY,
  loadKeptBoth,
  looksIdentical,
  saveKeptBoth,
  serviceKey,
} from '../duplicates';

jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));

const NOW = new Date(localDate(2026, 6, 15, 10));
const sub = makeSubscription;

describe('serviceKey', () => {
  it.each([
    ['Disney+', 'Disney Plus'],
    ['disney plus', ' Disney  Plus '],
    ['AT&T', 'at and t'],
    ['YouTube Premium', 'youtube-premium'],
    ['Kellogg’s', "Kellogg's"],
    ['Crème', 'crème'],
    ['YouTube\u2011Premium', 'YouTube Premium'],
    ['Netflix\u2026', 'Netflix'],
    ['Apple\u00A0TV', 'Apple TV'],
    ['\u00ABHulu\u00BB', 'Hulu'],
    ['YouTube\uFF0CPremium', 'YouTube Premium'],
    ['Disney\uFF0B', 'Disney Plus'],
    ['\u300C\u30CF\u30A4\u30AD\u30E5\u30FC\u300D', '\u30CF\u30A4\u30AD\u30E5\u30FC'],
  ])('matches %s and %s', (a, b) => {
    expect(serviceKey(a)).toBe(serviceKey(b));
  });
  it('keeps different services apart and empties pure punctuation', () => {
    expect(serviceKey('Netflix')).not.toBe(serviceKey('Netflix Premium'));
    expect(serviceKey('Crème')).not.toBe(serviceKey('Creme'));
    expect(serviceKey(' ... ')).toBe('');
    // CJK letters and numerals are kept, only CJK punctuation is dropped.
    expect(serviceKey('\u4F50\u3005\u6728')).not.toBe(serviceKey('\u4F50\u6728'));
    expect(serviceKey('\u3007')).toBe('\u3007');
  });
});

describe('findMatches', () => {
  const current = sub({ id: 'a', serviceName: 'Netflix' });
  const ended = sub({
    id: 'b',
    serviceName: 'netflix',
    startDate: localDate(2026, 1, 1),
    endDate: localDate(2026, 3, 9),
  });
  const archived = sub({ id: 'c', serviceName: 'Netflix', status: 'Archived' });
  const other = sub({ id: 'd', serviceName: 'Spotify' });

  it('finds other non-archived subscriptions, current ones first', () => {
    expect(
      findMatches([ended, archived, other, current], 'NETFLIX ', undefined, NOW).map((s) => s.id)
    ).toEqual(['a', 'b']);
  });
  it('never matches the subscription being edited, even after it synced', () => {
    expect(findMatches([current, ended], 'Netflix', { id: 'a' }, NOW).map((s) => s.id)).toEqual([
      'b',
    ]);
    const synced = sub({ id: 'synced_local_x', localOriginId: 'local_x', serviceName: 'Netflix' });
    expect(findMatches([synced], 'Netflix', { id: 'local_x' }, NOW)).toEqual([]);
    expect(
      findMatches([sub({ id: 'local_x', serviceName: 'Netflix' })], 'Netflix', synced, NOW)
    ).toEqual([]);
  });
  it('matches nothing for an empty name', () => {
    expect(findMatches([current], '  ', undefined, NOW)).toEqual([]);
  });
});

it('treats paused as current and ended or archived as not', () => {
  expect(isCurrent(sub({ status: 'Paused' }), NOW)).toBe(true);
  expect(isCurrent(sub({ status: 'Archived' }), NOW)).toBe(false);
  expect(isCurrent(sub({ endDate: localDate(2026, 6, 14) }), NOW)).toBe(false);
  expect(isCurrent(sub({ endDate: localDate(2026, 6, 15) }), NOW)).toBe(true);
});

it('calls same price, currency and cycle identical', () => {
  expect(looksIdentical(sub(), sub({ currency: 'usd' }))).toBe(true);
  expect(looksIdentical(sub(), sub({ amount: 9 }))).toBe(false);
  expect(looksIdentical(sub(), sub({ billingCycle: 'Yearly' }))).toBe(false);
});

describe('duplicateGroups', () => {
  it('groups two or more current subscriptions for a service, by name', () => {
    const groups = duplicateGroups(
      [
        sub({ id: 'n1', serviceName: 'Netflix' }),
        sub({ id: 's1', serviceName: 'Spotify' }),
        sub({ id: 'n2', serviceName: 'netflix' }),
        sub({ id: 'd1', serviceName: 'Disney+' }),
        sub({ id: 'd2', serviceName: 'Disney Plus' }),
        sub({ id: 's2', serviceName: 'Spotify', endDate: localDate(2026, 1, 1) }),
        sub({ id: 'n3', serviceName: 'Netflix', status: 'Archived' }),
      ],
      NOW
    );
    expect(groups.map((g) => [g.name, g.ids])).toEqual([
      ['Disney+', ['d1', 'd2']],
      ['Netflix', ['n1', 'n2']],
    ]);
  });
  it('signs a group by its exact members, stable across sync', () => {
    const [before] = duplicateGroups(
      [sub({ id: 'a', serviceName: 'Netflix' }), sub({ id: 'local_b', serviceName: 'Netflix' })],
      NOW
    );
    const [after] = duplicateGroups(
      [
        sub({ id: 'a', serviceName: 'Netflix' }),
        sub({ id: 'synced_local_b', localOriginId: 'local_b', serviceName: 'Netflix' }),
      ],
      NOW
    );
    expect(after.signature).toBe(before.signature);
    const [third] = duplicateGroups(
      [
        sub({ id: 'a', serviceName: 'Netflix' }),
        sub({ id: 'local_b', serviceName: 'Netflix' }),
        sub({ id: 'c', serviceName: 'Netflix' }),
      ],
      NOW
    );
    expect(third.signature).not.toBe(before.signature);
  });
});

it('stores Keep both on the device and survives a damaged value', async () => {
  await AsyncStorage.clear();
  expect(await loadKeptBoth()).toEqual(new Set());
  await saveKeptBoth(new Set(['netflix:a,b']));
  expect(await loadKeptBoth()).toEqual(new Set(['netflix:a,b']));
  await AsyncStorage.setItem(KEPT_BOTH_KEY, '{bad');
  expect(await loadKeptBoth()).toEqual(new Set());
});

it('flags import rows with the same tidied name as possible duplicates', () => {
  const existing = [sub({ id: 'x', serviceName: 'Disney+' })];
  const parsed = parseBackup(
    generateCSV([sub({ id: 'y', serviceName: 'Disney Plus', amount: 8 })], 'system', true)
  );
  expect(previewBackup(parsed, existing, [])[0].verdict).toBe('possible duplicate');
});

it('ignores names made only of punctuation when importing', () => {
  const parsed = parseBackup(generateCSV([sub({ id: 'y', serviceName: '!!!' })], 'system', true));
  expect(previewBackup(parsed, [sub({ id: 'x', serviceName: '...' })], [])[0].verdict).toBe('new');
});

it('searches by tidied name as well as by text', () => {
  expect(matchesSearch('Disney Plus', 'Disney+')).toBe(true);
  expect(matchesSearch('Disney+', 'disney plus')).toBe(true);
  expect(matchesSearch('Netflix', 'flix')).toBe(true);
  expect(matchesSearch('Netflix', 'Spotify')).toBe(false);
  expect(matchesSearch('Netflix', '  ')).toBe(true);
  // Punctuation-only text still searches literally instead of matching everything.
  expect(matchesSearch('Netflix', '...')).toBe(false);
});
