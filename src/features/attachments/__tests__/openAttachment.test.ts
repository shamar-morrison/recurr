import { File } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import { clearAttachmentCache, openPdf } from '../openAttachment';
import type { Attachment } from '../types';

const mockFiles = new Set<string>();
const mockDeleted: string[] = [];
jest.mock('expo-file-system', () => {
  class MockDirectory {
    create() {}
    get exists() {
      return true;
    }
    delete() {
      mockDeleted.push('folder');
      mockFiles.clear();
    }
  }
  class MockFile {
    uri: string;
    contentUri: string;
    constructor(_dir: unknown, mockName: string) {
      this.uri = `file:///cache/attachments/${mockName}`;
      this.contentUri = `content://cache/${mockName}`;
    }
    move(to: { uri: string }) {
      mockFiles.delete(this.uri);
      mockFiles.add(to.uri);
      this.uri = to.uri;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      mockDeleted.push(this.uri);
      mockFiles.delete(this.uri);
    }
    static downloadFileAsync = jest.fn();
  }
  return { Directory: MockDirectory, File: MockFile, Paths: { cache: {} } };
});
jest.mock('expo-image', () => ({
  Image: { clearDiskCache: jest.fn(async () => true), clearMemoryCache: jest.fn(async () => true) },
}));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({})) }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('../attachmentsRepo', () => ({ attachmentUrl: jest.fn(async () => 'https://file') }));

const download = (File as unknown as { downloadFileAsync: jest.Mock }).downloadFileAsync;
const launch = IntentLauncher.startActivityAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;
const pdf: Attachment = {
  id: 'p1',
  subscriptionId: 's1',
  name: 'bill.pdf',
  kind: 'pdf',
  mimeType: 'application/pdf',
  size: 1,
  path: 'users/u/attachments/p1.pdf',
  createdAt: 1,
};
const URI = 'file:///cache/attachments/p1.pdf';
const flush = () => new Promise((r) => setImmediate(r));

beforeEach(() => {
  jest.clearAllMocks();
  mockFiles.clear();
  mockDeleted.length = 0;
  // Writes wherever it's told to.
  download.mockImplementation(async (_url: string, to: { uri: string }) => mockFiles.add(to.uri));
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('downloads once and opens the PDF in a viewer', async () => {
  await openPdf(pdf);
  await openPdf(pdf);
  expect(download).toHaveBeenCalledTimes(1);
  expect(launch).toHaveBeenCalledWith('android.intent.action.VIEW', {
    data: 'content://cache/p1.pdf',
    type: 'application/pdf',
    flags: 1,
  });
});

it('removes a partly downloaded file so the next open downloads again', async () => {
  download.mockImplementationOnce(async (_url: string, to: { uri: string }) => {
    mockFiles.add(to.uri); // written in part
    throw new Error('connection lost');
  });
  await expect(openPdf(pdf)).rejects.toThrow('connection lost');
  expect([...mockFiles]).toEqual([]);
  await openPdf(pdf);
  expect(download).toHaveBeenCalledTimes(2);
  expect([...mockFiles]).toEqual([URI]);
});

it('never removes a file another open finished when its own download fails', async () => {
  let fail!: () => void;
  download.mockImplementationOnce(
    (_url: string, to: { uri: string }) =>
      new Promise((_r, reject) => {
        fail = () => {
          mockFiles.add(to.uri);
          reject(new Error('connection lost'));
        };
      })
  );
  const first = openPdf(pdf);
  await flush();
  await openPdf(pdf); // a second open, e.g. from a remounted screen, succeeds
  fail();
  await expect(first).rejects.toThrow('connection lost');
  expect([...mockFiles]).toEqual([URI]);
});

it('never opens a PDF that finished downloading after sign-out', async () => {
  let finish!: () => void;
  download.mockImplementationOnce(
    (_url: string, to: { uri: string }) =>
      new Promise<void>((r) => {
        finish = () => {
          mockFiles.add(to.uri);
          r();
        };
      })
  );
  const opening = openPdf(pdf);
  await flush();
  await clearAttachmentCache();
  finish();
  await opening;
  expect(launch).not.toHaveBeenCalled();
  expect([...mockFiles]).toEqual([]);
});

it('falls back to the share sheet, and says so when nothing can open it', async () => {
  launch.mockRejectedValueOnce(new Error('no viewer'));
  await openPdf(pdf);
  await flush();
  expect(share).toHaveBeenCalledWith(URI, { mimeType: 'application/pdf' });
  expect(Alert.alert).not.toHaveBeenCalled();

  launch.mockRejectedValueOnce(new Error('no viewer'));
  share.mockRejectedValueOnce(new Error('no share'));
  await openPdf(pdf);
  await flush();
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Couldn’t open the PDF');
});
