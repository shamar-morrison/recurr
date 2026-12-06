import {
  deleteAttachment,
  deleteSubscriptionAttachments,
  listAttachments,
  readAttachment,
  uploadAttachment,
} from '../attachmentsRepo';
import type { Attachment, PickedFile } from '../types';

const mockSteps: string[] = [];
let mockStepHook: ((step: string) => void) | null = null;
const mockStep = (step: string) => {
  mockSteps.push(step);
  mockStepHook?.(step);
};
const mockDocs = new Map<string, Record<string, unknown>>();
let mockSetDocError: Error | null = null;
let mockDeleteObjectError: { code: string } | null = null;
let mockDeleteDocError: Error | null = null;
let mockUploadError: { code: string } | null = null;
const mockTask = { cancel: jest.fn() };

jest.mock('@/src/lib/firebase', () => ({
  firestore: {},
  getFirebaseStorage: () => ({}),
}));
jest.mock('firebase/firestore', () => ({
  collection: (_: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: (col: { path: string }, id = 'new-id') => ({ id, path: `${col.path}/${id}` }),
  where: (field: string, _op: string, value: unknown) => ({ field, value }),
  query: (col: unknown, filter: { field: string; value: unknown }) => ({ col, filter }),
  getDocs: async ({ filter }: { filter: { field: string; value: unknown } }) => ({
    docs: [...mockDocs.entries()]
      .filter(([, data]) => data[filter.field] === filter.value)
      .map(([id, data]) => ({ id, data: () => data })),
  }),
  setDoc: async (ref: { id: string }, data: Record<string, unknown>) => {
    mockStep(`setDoc ${ref.id}`);
    if (mockSetDocError) throw mockSetDocError;
    mockDocs.set(ref.id, data);
  },
  deleteDoc: async (ref: { id: string }) => {
    mockStep(`deleteDoc ${ref.id}`);
    if (mockDeleteDocError) throw mockDeleteDocError;
    mockDocs.delete(ref.id);
  },
}));
jest.mock('firebase/storage', () => ({
  ref: (_: unknown, path: string) => ({ path }),
  uploadBytesResumable: (ref: { path: string }, _blob: unknown, meta: { contentType: string }) => {
    mockStep(`upload ${ref.path} ${meta.contentType}`);
    let progress: ((s: { bytesTransferred: number; totalBytes: number }) => void) | undefined;
    const done = Promise.resolve().then(() => {
      progress?.({ bytesTransferred: 5, totalBytes: 10 });
      if (mockUploadError) throw mockUploadError;
    });
    return Object.assign(done, {
      ...mockTask,
      on: (_e: string, next: typeof progress) => (progress = next),
    });
  },
  deleteObject: async (ref: { path: string }) => {
    mockStep(`deleteObject ${ref.path}`);
    if (mockDeleteObjectError) throw mockDeleteObjectError;
  },
  getDownloadURL: async (ref: { path: string }) => `https://files/${ref.path}`,
}));

const file: PickedFile = {
  uri: 'file:///cache/p.jpg',
  name: 'Receipt Jun 23, 2026',
  kind: 'image',
  mimeType: 'image/jpeg',
  size: 1234,
};
const stored = (id: string, extra: Partial<Attachment> = {}): Attachment => ({
  id,
  subscriptionId: 's1',
  name: id,
  kind: 'image',
  mimeType: 'image/jpeg',
  size: 1,
  path: `users/u/attachments/${id}.jpg`,
  createdAt: 1,
  ...extra,
});

beforeEach(() => {
  mockSteps.length = 0;
  mockStepHook = null;
  mockDocs.clear();
  mockSetDocError = null;
  mockDeleteObjectError = null;
  mockDeleteDocError = null;
  mockUploadError = null;
  global.fetch = jest.fn(async () => ({ blob: async () => ({}) })) as unknown as typeof fetch;
});

describe('uploadAttachment', () => {
  it('uploads, then records the file with its charge date', async () => {
    const onProgress = jest.fn();
    const saved = await uploadAttachment(
      'u',
      { subscriptionId: 's1', chargeDate: '2026-06-23' },
      file,
      { onProgress }
    );
    expect(mockSteps).toEqual([
      'upload users/u/attachments/new-id.jpg image/jpeg',
      'setDoc new-id',
    ]);
    expect(onProgress).toHaveBeenCalledWith(0.5);
    expect(saved).toMatchObject({
      id: 'new-id',
      subscriptionId: 's1',
      chargeDate: '2026-06-23',
      path: 'users/u/attachments/new-id.jpg',
    });
    expect(mockDocs.get('new-id')).not.toHaveProperty('id');
  });

  it('removes the uploaded file if it cannot be recorded', async () => {
    mockSetDocError = new Error('denied');
    await expect(
      uploadAttachment(
        'u',
        { subscriptionId: 's1' },
        { ...file, kind: 'pdf', mimeType: 'application/pdf' }
      )
    ).rejects.toThrow('denied');
    expect(mockSteps).toEqual([
      'upload users/u/attachments/new-id.pdf application/pdf',
      'setDoc new-id',
      'deleteObject users/u/attachments/new-id.pdf',
    ]);
  });

  it('records nothing when the upload fails or is cancelled', async () => {
    mockUploadError = { code: 'storage/canceled' };
    const controller = new AbortController();
    const upload = uploadAttachment('u', { subscriptionId: 's1' }, file, {
      signal: controller.signal,
    });
    controller.abort();
    await expect(upload).rejects.toEqual({ code: 'storage/canceled' });
    expect(mockTask.cancel).toHaveBeenCalled();
    expect(mockSteps).toEqual(['upload users/u/attachments/new-id.jpg image/jpeg']);
  });
});

describe('a cancel after the transfer finished', () => {
  it('removes the file instead of recording it', async () => {
    const controller = new AbortController();
    mockStepHook = (step) => step.startsWith('upload') && controller.abort();
    await expect(
      uploadAttachment('u', { subscriptionId: 's1' }, file, { signal: controller.signal })
    ).rejects.toEqual({ code: 'storage/canceled' });
    expect(mockSteps).toEqual([
      'upload users/u/attachments/new-id.jpg image/jpeg',
      'deleteObject users/u/attachments/new-id.jpg',
    ]);
  });

  it('removes the file and its record if it lands while recording', async () => {
    const controller = new AbortController();
    mockStepHook = (step) => step.startsWith('setDoc') && controller.abort();
    await expect(
      uploadAttachment('u', { subscriptionId: 's1' }, file, { signal: controller.signal })
    ).rejects.toEqual({ code: 'storage/canceled' });
    expect(mockSteps.slice(-2)).toEqual([
      'deleteDoc new-id',
      'deleteObject users/u/attachments/new-id.jpg',
    ]);
    expect(mockDocs.has('new-id')).toBe(false);
  });

  it('keeps the upload if its record can’t be removed, so no record loses its file', async () => {
    const controller = new AbortController();
    mockStepHook = (step) => step.startsWith('setDoc') && controller.abort();
    mockDeleteDocError = new Error('offline');
    const saved = await uploadAttachment('u', { subscriptionId: 's1' }, file, {
      signal: controller.signal,
    });
    expect(saved.id).toBe('new-id');
    expect(mockSteps).not.toContain('deleteObject users/u/attachments/new-id.jpg');
  });
});

describe('deleteAttachment', () => {
  it('deletes the file before its record', async () => {
    await deleteAttachment('u', stored('a'));
    expect(mockSteps).toEqual(['deleteObject users/u/attachments/a.jpg', 'deleteDoc a']);
  });

  it('still removes the record when the file is already gone', async () => {
    mockDeleteObjectError = { code: 'storage/object-not-found' };
    await deleteAttachment('u', stored('a'));
    expect(mockSteps).toContain('deleteDoc a');
  });

  it('keeps the record when the file could not be deleted', async () => {
    mockDeleteObjectError = { code: 'storage/retry-limit-exceeded' };
    await expect(deleteAttachment('u', stored('a'))).rejects.toBeTruthy();
    expect(mockSteps).not.toContain('deleteDoc a');
  });
});

it('lists a subscription’s valid files, newest first', async () => {
  const { id: _a, ...older } = stored('a', { createdAt: 1 });
  const { id: _b, ...newer } = stored('b', { createdAt: 2 });
  mockDocs.set('a', older);
  mockDocs.set('b', newer);
  mockDocs.set('other', { ...older, subscriptionId: 's2' });
  mockDocs.set('broken', { subscriptionId: 's1' });
  expect((await listAttachments('u', 's1')).map((a) => a.id)).toEqual(['b', 'a']);
});

it('deletes every file of a deleted subscription, carrying on past failures', async () => {
  const { id: _a, ...a } = stored('a');
  const { id: _b, ...b } = stored('b');
  mockDocs.set('a', a);
  mockDocs.set('b', b);
  mockDeleteObjectError = { code: 'storage/unknown' };
  await deleteSubscriptionAttachments('u', 's1');
  expect(mockSteps.filter((s) => s.startsWith('deleteObject'))).toHaveLength(2);
});

it('reads stored records defensively', () => {
  expect(readAttachment('x', { subscriptionId: 's1', path: 'p', kind: 'gif' })).toBeNull();
  expect(readAttachment('x', { subscriptionId: 's1', path: 'p', kind: 'pdf' })).toEqual({
    id: 'x',
    subscriptionId: 's1',
    name: 'File',
    kind: 'pdf',
    mimeType: '',
    size: 0,
    path: 'p',
    createdAt: 0,
  });
});
