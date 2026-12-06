import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { AttachmentError, pickAttachment, shrinkPhoto } from '../pickAttachment';
import { MAX_FILE_BYTES } from '../types';

const mockDeleted: string[] = [];
const mockSizes = new Map<string, number>();
jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
  File: jest.fn().mockImplementation((uri: string) => ({
    exists: true,
    size: mockSizes.get(uri) ?? 1000,
    delete: () => mockDeleted.push(uri),
  })),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
const mockResize = jest.fn();
let mockRenderError: Error | null = null;
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: () => ({
      resize: mockResize,
      renderAsync: async () => {
        if (mockRenderError) throw mockRenderError;
        return { saveAsync: async () => ({ uri: 'file:///cache/small.jpg' }) };
      },
    }),
  },
}));

const getDocument = DocumentPicker.getDocumentAsync as jest.Mock;
const camera = ImagePicker.launchCameraAsync as jest.Mock;
const library = ImagePicker.launchImageLibraryAsync as jest.Mock;
const cameraPermission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const NOW = new Date(2026, 5, 23);

beforeEach(() => {
  mockDeleted.length = 0;
  mockSizes.clear();
  mockResize.mockClear();
  mockRenderError = null;
  jest.clearAllMocks();
});

describe('PDFs', () => {
  it('returns the picked PDF with its name', async () => {
    getDocument.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/bill.pdf', name: 'bill.pdf', size: 2000 }],
    });
    expect(await pickAttachment('pdf', NOW)).toEqual({
      uri: 'file:///cache/bill.pdf',
      name: 'bill.pdf',
      kind: 'pdf',
      mimeType: 'application/pdf',
      size: 2000,
    });
    expect(getDocument).toHaveBeenCalledWith({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
  });

  it('refuses a PDF over 10 MB and removes its copy', async () => {
    getDocument.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/big.pdf', name: 'big.pdf', size: MAX_FILE_BYTES + 1 }],
    });
    await expect(pickAttachment('pdf')).rejects.toMatchObject({ code: 'too-large' });
    expect(mockDeleted).toEqual(['file:///cache/big.pdf']);
  });

  it('returns null when cancelled', async () => {
    getDocument.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickAttachment('pdf')).toBeNull();
  });
});

describe('photos', () => {
  it('asks for the camera, then returns a shrunk JPEG named for the day', async () => {
    cameraPermission.mockResolvedValue({ granted: true });
    camera.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/raw.jpg', width: 4000, height: 3000 }],
    });
    const picked = await pickAttachment('camera', NOW);
    expect(mockResize).toHaveBeenCalledWith({ width: 2000 });
    expect(picked).toMatchObject({
      uri: 'file:///cache/small.jpg',
      kind: 'image',
      mimeType: 'image/jpeg',
      size: 1000,
    });
    expect(picked!.name).toMatch(/^Receipt .*2026/);
    expect(mockDeleted).toEqual(['file:///cache/raw.jpg']);
  });

  it('explains when camera access is off', async () => {
    cameraPermission.mockResolvedValue({ granted: false });
    const error = await pickAttachment('camera').catch((e) => e);
    expect(error).toBeInstanceOf(AttachmentError);
    expect(error.code).toBe('camera-denied');
    expect(camera).not.toHaveBeenCalled();
  });

  it('chooses from the library without asking for any permission', async () => {
    library.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickAttachment('photo')).toBeNull();
    expect(cameraPermission).not.toHaveBeenCalled();
  });

  it('resizes by height for tall photos, and leaves small ones as they are', async () => {
    await shrinkPhoto('file:///cache/tall.jpg', 1500, 4000, NOW);
    expect(mockResize).toHaveBeenLastCalledWith({ height: 2000 });
    mockResize.mockClear();
    await shrinkPhoto('file:///cache/small-in.jpg', 800, 600, NOW);
    expect(mockResize).not.toHaveBeenCalled();
  });

  it('never deletes a file outside the app’s cache', async () => {
    await shrinkPhoto('content://media/photo.jpg', 800, 600, NOW);
    expect(mockDeleted).toEqual([]);
  });

  it('explains an unreadable photo', async () => {
    mockRenderError = new Error('decode');
    await expect(shrinkPhoto('file:///cache/x.jpg', 10, 10)).rejects.toMatchObject({
      code: 'unreadable',
    });
  });
});
