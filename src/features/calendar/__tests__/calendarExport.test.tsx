import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { shareCalendar } from '../exportCalendar';
import { useCalendarExport } from '../useCalendarExport';

const mockFiles: { name: string; content?: string; deleted: boolean }[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: jest.fn().mockImplementation((_dir: string, name: string) => {
    const record = { name, content: undefined as string | undefined, deleted: false };
    mockFiles.push(record);
    return {
      uri: `file:///cache/${name}`,
      create: () => {},
      write: async (content: string) => {
        record.content = content;
      },
      delete: async () => {
        record.deleted = true;
      },
    };
  }),
}));
const mockShare = jest.fn(async (..._args: unknown[]) => {});
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...args: unknown[]) => mockShare(...args),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
let mockPremium = true;
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ isPremium: mockPremium, user: { uid: 'u' } }),
}));
const mockList = jest.fn();
jest.mock('@/src/features/subscriptions/subscriptionsRepo', () => ({
  listSubscriptions: (...a: unknown[]) => mockList(...a),
}));

const NOW = new Date(localDate(2026, 6, 15, 10));
const sub = makeSubscription({ startDate: localDate(2026, 1, 15) });

beforeEach(() => {
  mockFiles.length = 0;
  mockShare.mockClear();
  mockPush.mockClear();
  mockList.mockReset().mockResolvedValue([sub]);
  mockPremium = true;
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

/** Press the alert button with this label. */
const press = async (label: string) => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)[2] as {
    text: string;
    onPress?: () => void;
  }[];
  await act(async () => buttons.find((b) => b.text === label)!.onPress!());
};

it('writes an .ics file and shares it as a calendar, keeping it for the receiving app', async () => {
  expect(await shareCalendar([sub], NOW)).toBe('shared');
  expect(mockFiles).toEqual([
    {
      name: 'recurr-charges.ics',
      content: expect.stringContaining('BEGIN:VEVENT'),
      deleted: false,
    },
  ]);
  expect(mockShare).toHaveBeenCalledWith('file:///cache/recurr-charges.ics', {
    mimeType: 'text/calendar',
    dialogTitle: 'Add charges to calendar',
  });
});

it('shares nothing when no charge is coming up', async () => {
  expect(await shareCalendar([makeSubscription({ status: 'Paused' })], NOW)).toBe('empty');
  expect(mockFiles).toEqual([]);
  expect(mockShare).not.toHaveBeenCalled();
});

it('sends free users to the paywall', async () => {
  mockPremium = false;
  const { result } = await renderHook(() => useCalendarExport());
  result.current();
  expect(mockPush).toHaveBeenCalledWith('/paywall');
  expect(Alert.alert).not.toHaveBeenCalled();
});

it('explains the snapshot, then exports on confirm', async () => {
  const { result } = await renderHook(() => useCalendarExport());
  result.current();
  expect((Alert.alert as jest.Mock).mock.calls[0][1]).toMatch(
    /delete any events that no longer apply/
  );
  expect(mockList).not.toHaveBeenCalled();
  await press('Export');
  expect(mockList).toHaveBeenCalledWith('u');
  expect(mockShare).toHaveBeenCalledTimes(1);
});

it('says when there is nothing to export and when export fails', async () => {
  const { result } = await renderHook(() => useCalendarExport());
  mockList.mockResolvedValue([]);
  result.current();
  await press('Export');
  expect((Alert.alert as jest.Mock).mock.calls.at(-1)[0]).toBe('Nothing to export');
  mockList.mockRejectedValue(new Error('offline'));
  result.current();
  await press('Export');
  expect((Alert.alert as jest.Mock).mock.calls.at(-1)[0]).toBe('Export failed');
});
