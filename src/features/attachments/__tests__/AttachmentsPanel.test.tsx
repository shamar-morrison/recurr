import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { Alert } from 'react-native';

import { AttachmentsPanel, formatFileSize } from '../components/AttachmentsPanel';
import { openPdf } from '../openAttachment';
import type { Attachment } from '../types';
import type { PendingUpload } from '../useAttachments';

let mockPremium = true;
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ isPremium: mockPremium }),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
const mockRefetchUrl = jest.fn();
let mockUrl: { data?: string; isError: boolean } = { data: 'https://file', isError: false };
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ ...mockUrl, refetch: mockRefetchUrl }),
}));
jest.mock('../openAttachment', () => ({ openPdf: jest.fn(async () => {}) }));
jest.mock('../attachmentsRepo', () => ({ attachmentUrl: jest.fn() }));

const mockFiles = {
  attachments: [] as Attachment[],
  pending: [] as PendingUpload[],
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
  add: jest.fn(),
  remove: jest.fn(),
};
jest.mock('../useAttachments', () => ({ useAttachments: () => mockFiles }));

const file = (id: string, extra: Partial<Attachment> = {}): Attachment => ({
  id,
  subscriptionId: 's1',
  name: `File ${id}`,
  kind: 'image',
  mimeType: 'image/jpeg',
  size: 420 * 1024,
  path: `p/${id}`,
  createdAt: new Date(2026, 5, 1).getTime(),
  ...extra,
});
const formatDay = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;

beforeEach(() => {
  jest.clearAllMocks();
  mockPremium = true;
  mockUrl = { data: 'https://file', isError: false };
  Object.assign(mockFiles, { attachments: [], pending: [], isLoading: false, isError: false });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('invites a first file, then adds one from the chosen source', async () => {
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  expect(screen.getByText(/Keep receipts, invoices and confirmations/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('attachmentAdd'));
  await fireEvent.press(screen.getByTestId('attachmentSource_camera'));
  expect(mockFiles.add).toHaveBeenCalledWith('camera', undefined);
  expect(screen.queryByTestId('attachmentSource_camera')).toBeNull();
});

it('sends free users to the paywall, but keeps their files usable', async () => {
  mockPremium = false;
  mockFiles.attachments = [file('a')];
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  await fireEvent.press(screen.getByTestId('attachmentAdd'));
  expect(router.push).toHaveBeenCalledWith('/paywall');
  expect(screen.queryByTestId('attachmentSource_camera')).toBeNull();
  await fireEvent.press(screen.getByTestId('attachmentDelete_a'));
  const buttons = (Alert.alert as jest.Mock).mock.calls[0][2];
  buttons.find((b: { text: string }) => b.text === 'Delete').onPress();
  expect(mockFiles.remove).toHaveBeenCalledWith(mockFiles.attachments[0]);
});

it('labels each file with its charge or the day it was added, and its size', async () => {
  mockFiles.attachments = [file('a', { chargeDate: '2026-06-23' }), file('b')];
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  expect(screen.getByText('6/23 charge · 420 KB')).toBeTruthy();
  expect(screen.getByText('Added 6/1 · 420 KB')).toBeTruthy();
});

it('shows only one charge’s receipts and attaches new ones to it', async () => {
  mockFiles.attachments = [file('a', { chargeDate: '2026-06-23' }), file('b')];
  await render(
    <AttachmentsPanel subscriptionId="s1" chargeDate="2026-06-23" formatDay={formatDay} />
  );
  expect(screen.getByTestId('attachment_a')).toBeTruthy();
  expect(screen.queryByTestId('attachment_b')).toBeNull();
  expect(screen.getByText('Add a receipt')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('attachmentAdd'));
  await fireEvent.press(screen.getByTestId('attachmentSource_pdf'));
  expect(mockFiles.add).toHaveBeenCalledWith('pdf', '2026-06-23');
});

it('opens photos in the app and PDFs in the phone’s viewer', async () => {
  mockFiles.attachments = [file('a'), file('b', { kind: 'pdf', mimeType: 'application/pdf' })];
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  await fireEvent.press(screen.getByTestId('attachment_a'));
  expect(screen.getByTestId('attachmentViewerClose')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('attachmentViewerClose'));
  await fireEvent.press(screen.getByTestId('attachment_b'));
  expect(openPdf).toHaveBeenCalledWith(mockFiles.attachments[1]);
});

it('says when a PDF can’t be opened', async () => {
  (openPdf as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockFiles.attachments = [file('b', { kind: 'pdf' })];
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  await fireEvent.press(screen.getByTestId('attachment_b'));
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Couldn’t open the file');
});

it('shows uploads in progress, which can be cancelled', async () => {
  const cancel = jest.fn();
  mockFiles.pending = [{ key: 'k', name: 'Receipt', progress: 0.42, cancel }];
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  expect(screen.getByText('Uploading 42%')).toBeTruthy();
  expect(screen.queryByText(/Keep receipts/)).toBeNull();
  await fireEvent.press(screen.getByTestId('attachmentCancelUpload'));
  expect(cancel).toHaveBeenCalled();
});

it('offers a retry when the list can’t load', async () => {
  mockFiles.isError = true;
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  await fireEvent.press(screen.getByText(/Couldn’t load your files/));
  expect(mockFiles.refetch).toHaveBeenCalled();
});

it('formats file sizes', () => {
  expect(formatFileSize(900)).toBe('900 B');
  expect(formatFileSize(420 * 1024)).toBe('420 KB');
  expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
});

it('offers a retry when a photo can’t be loaded', async () => {
  mockUrl = { isError: true };
  mockFiles.attachments = [file('a')];
  await render(<AttachmentsPanel subscriptionId="s1" formatDay={formatDay} />);
  await fireEvent.press(screen.getByTestId('attachment_a'));
  await fireEvent.press(screen.getByTestId('attachmentViewerRetry'));
  expect(mockRefetchUrl).toHaveBeenCalled();
});
