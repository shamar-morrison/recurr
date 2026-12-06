import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import { deleteAttachment, listAttachments, uploadAttachment } from '../attachmentsRepo';
import { AttachmentError, pickAttachment } from '../pickAttachment';
import { MAX_ATTACHMENTS, type Attachment, type PickedFile } from '../types';
import { useAttachments } from '../useAttachments';

jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'u' } }),
}));
jest.mock('../attachmentsRepo', () => ({
  listAttachments: jest.fn(),
  uploadAttachment: jest.fn(),
  deleteAttachment: jest.fn(),
}));
jest.mock('../pickAttachment', () => {
  const actual = jest.requireActual('../pickAttachment');
  return { ...actual, pickAttachment: jest.fn(), discardTemp: jest.fn() };
});

const list = listAttachments as jest.Mock;
const upload = uploadAttachment as jest.Mock;
const remove = deleteAttachment as jest.Mock;
const pick = pickAttachment as jest.Mock;

const picked: PickedFile = {
  uri: 'file:///cache/p.jpg',
  name: 'Receipt',
  kind: 'image',
  mimeType: 'image/jpeg',
  size: 10,
};
const make = (id: string): Attachment => ({
  id,
  subscriptionId: 's1',
  name: id,
  kind: 'image',
  mimeType: 'image/jpeg',
  size: 1,
  path: `p/${id}`,
  createdAt: 1,
});

async function setup(subscriptionId = 's1', waitForList = true) {
  // No garbage-collection timers, so nothing is left running after a test.
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useAttachments(subscriptionId), { wrapper });
  if (waitForList) await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

beforeEach(() => {
  jest.clearAllMocks();
  list.mockResolvedValue([make('old')]);
  pick.mockResolvedValue(picked);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('uploads a picked file for a charge and puts it first in the list', async () => {
  upload.mockResolvedValue(make('new'));
  const { result } = await setup();
  await act(() => result.current.add('photo', '2026-06-23'));
  expect(upload).toHaveBeenCalledWith(
    'u',
    { subscriptionId: 's1', chargeDate: '2026-06-23' },
    picked,
    expect.objectContaining({ signal: expect.any(Object) })
  );
  await waitFor(() => expect(result.current.attachments.map((a) => a.id)).toEqual(['new', 'old']));
  expect(result.current.pending).toEqual([]);
});

it('shows the upload while it runs, and a cancel says nothing', async () => {
  let fail!: (e: unknown) => void;
  upload.mockImplementation(() => new Promise((_r, reject) => (fail = reject)));
  const { result } = await setup();
  let adding!: Promise<void>;
  await act(async () => {
    adding = result.current.add('photo');
  });
  expect(result.current.pending).toHaveLength(1);
  await act(async () => {
    result.current.pending[0].cancel();
    fail({ code: 'storage/canceled' });
    await adding;
  });
  expect(result.current.pending).toEqual([]);
  expect(Alert.alert).not.toHaveBeenCalled();
  // Refreshed, in case a refresh listed the record the cancel removed.
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
});

it('explains a failed upload', async () => {
  upload.mockRejectedValue(new Error('offline'));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result } = await setup();
  await act(() => result.current.add('pdf'));
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Upload failed');
});

it('stops at the file limit without opening a picker', async () => {
  list.mockResolvedValue(Array.from({ length: MAX_ATTACHMENTS }, (_, i) => make(`a${i}`)));
  const { result } = await setup();
  await act(() => result.current.add('photo'));
  expect(pick).not.toHaveBeenCalled();
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('No room for more files');
});

it('offers the settings when camera access is off', async () => {
  pick.mockRejectedValue(new AttachmentError('Allow camera access', 'camera-denied'));
  const { result } = await setup();
  await act(() => result.current.add('camera'));
  const [title, , buttons] = (Alert.alert as jest.Mock).mock.calls[0];
  expect(title).toBe('Camera access is off');
  expect(buttons.map((b: { text: string }) => b.text)).toEqual(['Not now', 'Open settings']);
  expect(upload).not.toHaveBeenCalled();
});

it('ignores a second tap while the picker is open', async () => {
  let choose!: (f: PickedFile | null) => void;
  pick.mockImplementation(() => new Promise((r) => (choose = r)));
  const { result } = await setup();
  await act(async () => {
    const first = result.current.add('photo');
    await result.current.add('photo');
    choose(null);
    await first;
  });
  expect(pick).toHaveBeenCalledTimes(1);
});

it('deletes a file, keeping it listed if that fails', async () => {
  remove.mockRejectedValueOnce(new Error('offline'));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { result } = await setup();
  await act(() => result.current.remove(make('old')));
  expect(result.current.attachments).toHaveLength(1);
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Couldn’t delete the file');
  remove.mockResolvedValueOnce(undefined);
  await act(() => result.current.remove(make('old')));
  await waitFor(() => expect(result.current.attachments).toEqual([]));
});

it('waits for a subscription created offline to sync before adding files', async () => {
  const { result } = await setup('local_123');
  await act(() => result.current.add('photo'));
  expect(pick).not.toHaveBeenCalled();
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Still saving this subscription');
});

it('adds nothing until the list has loaded, so the limit is known', async () => {
  list.mockImplementation(() => new Promise(() => {}));
  const { result } = await setup('s1', false);
  await act(() => result.current.add('photo'));
  expect(pick).not.toHaveBeenCalled();
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Your files haven’t loaded yet');
});

it('lists an upload once even if a refresh already brought it in', async () => {
  upload.mockImplementation(async () => {
    list.mockResolvedValue([make('new'), make('old')]);
    await result.current.refetch();
    return make('new');
  });
  const { result } = await setup();
  await act(() => result.current.add('photo'));
  await waitFor(() => expect(result.current.attachments.map((a) => a.id)).toEqual(['new', 'old']));
});
