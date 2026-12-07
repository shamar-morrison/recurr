import * as Sharing from 'expo-sharing';

import { clearExportCache, exportData, exportSession } from '@/src/features/export/exportService';
import { makeSubscription } from '@/src/test-utils/makeSubscription';

/** A tiny in-memory cache folder: paths of the files that exist. */
const mockFiles = new Map<string, string>();
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}/${name}`;
    }
    get exists() {
      return [...mockFiles.keys()].some((p) => p.startsWith(`${this.uri}/`));
    }
    create() {}
    delete() {
      for (const p of [...mockFiles.keys()]) if (p.startsWith(`${this.uri}/`)) mockFiles.delete(p);
    }
  }
  class File {
    uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}/${name}`;
    }
    create() {
      mockFiles.set(this.uri, '');
    }
    write(content: string) {
      mockFiles.set(this.uri, content);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  }
  return { Directory, File, Paths: { cache: { uri: 'cache:' } } };
});
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

const share = Sharing.shareAsync as jest.Mock;
const subs = [makeSubscription({ serviceName: 'Netflix' })];

beforeEach(() => {
  mockFiles.clear();
  share.mockClear();
  jest.useFakeTimers({ now: new Date(2026, 11, 7, 10) });
});
afterEach(() => jest.useRealTimers());

it('keeps the shared file: the receiving app may read it after the share sheet closes', async () => {
  await exportData(subs, 'csv', true, 'system');
  const uri = 'cache:/exports/subscriptions_2026-12-07.csv';
  expect(share).toHaveBeenCalledWith(uri, expect.objectContaining({ mimeType: 'text/csv' }));
  expect(mockFiles.get(uri)).toContain('Netflix');
});

it('replaces earlier exports with the new one', async () => {
  mockFiles.set('cache:/exports/subscriptions_2026-11-01.csv', 'old');
  mockFiles.set('cache:/other.txt', 'not an export');
  await exportData(subs, 'markdown', true, 'system');
  expect([...mockFiles.keys()].sort()).toEqual([
    'cache:/exports/subscriptions_2026-12-07.md',
    'cache:/other.txt',
  ]);
});

it('clears exports on request (sign-out), leaving the rest of the cache', () => {
  mockFiles.set('cache:/exports/subscriptions_2026-12-07.csv', 'data');
  mockFiles.set('cache:/recurr-charges.ics', 'calendar');
  clearExportCache();
  expect([...mockFiles.keys()]).toEqual(['cache:/recurr-charges.ics']);
});

it('writes nothing when sharing is unavailable', async () => {
  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
  await expect(exportData(subs, 'csv', true, 'system')).rejects.toThrow();
  expect(mockFiles.size).toBe(0);
  expect(share).not.toHaveBeenCalled();
});

it('drops an export that was still running when the user signed out', async () => {
  const started = exportSession();
  clearExportCache(); // sign-out while the backup was loading
  await exportData(subs, 'csv', true, 'system', started);
  expect(mockFiles.size).toBe(0);
  expect(share).not.toHaveBeenCalled();
  // The next export, after signing in again, works.
  await exportData(subs, 'csv', true, 'system', exportSession());
  expect(share).toHaveBeenCalledTimes(1);
});

it('stops if sign-out happens while checking that sharing is available', async () => {
  (Sharing.isAvailableAsync as jest.Mock).mockImplementationOnce(async () => {
    clearExportCache();
    return true;
  });
  await exportData(subs, 'csv', true, 'system');
  expect(mockFiles.size).toBe(0);
  expect(share).not.toHaveBeenCalled();
});
