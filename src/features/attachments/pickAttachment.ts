import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { IMAGE_MAX_EDGE, IMAGE_QUALITY, MAX_FILE_BYTES, type PickedFile } from './types';
import { appLocale } from '@/src/i18n';

export type PickSource = 'camera' | 'photo' | 'pdf';

/** A reason a file can't be added, written for the person using the app. */
export class AttachmentError extends Error {
  constructor(
    message: string,
    readonly code: 'camera-denied' | 'too-large' | 'unreadable'
  ) {
    super(message);
  }
}

/** Deletes a temporary copy the app made, never a file somewhere else. */
export function discardTemp(uri: string) {
  if (!uri.startsWith(Paths.cache.uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The system clears the cache in time anyway.
  }
}

const photoName = (now: Date) =>
  `Receipt ${now.toLocaleDateString(appLocale(), { month: 'short', day: 'numeric', year: 'numeric' })}`;

const sizeOf = (uri: string, known?: number | null) => {
  if (typeof known === 'number' && known > 0) return known;
  try {
    return new File(uri).size ?? 0;
  } catch {
    return 0;
  }
};

/**
 * Lets the person take a photo, choose one, or choose a PDF. Photos come
 * back shrunk to a JPEG. Null if they cancel.
 */
export async function pickAttachment(
  source: PickSource,
  now = new Date()
): Promise<PickedFile | null> {
  if (source === 'pdf') {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return null;
    const asset = result.assets[0];
    const size = sizeOf(asset.uri, asset.size);
    if (size > MAX_FILE_BYTES) {
      discardTemp(asset.uri);
      throw new AttachmentError('That PDF is over 10 MB. Choose a smaller file.', 'too-large');
    }
    return {
      uri: asset.uri,
      name: asset.name?.trim() || 'Document.pdf',
      kind: 'pdf',
      mimeType: 'application/pdf',
      size,
    };
  }

  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted)
      throw new AttachmentError(
        'Allow camera access for Recurr to take a photo of a receipt.',
        'camera-denied'
      );
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;
  const photo = result.assets[0];
  return shrinkPhoto(photo.uri, photo.width, photo.height, now);
}

/** Resizes a photo so its longer side fits, and saves it as a JPEG. */
export async function shrinkPhoto(
  uri: string,
  width: number,
  height: number,
  now = new Date()
): Promise<PickedFile> {
  let saved: { uri: string };
  try {
    const context = ImageManipulator.manipulate(uri);
    const longer = Math.max(width, height);
    if (longer > IMAGE_MAX_EDGE)
      context.resize(width >= height ? { width: IMAGE_MAX_EDGE } : { height: IMAGE_MAX_EDGE });
    const image = await context.renderAsync();
    saved = await image.saveAsync({ compress: IMAGE_QUALITY, format: SaveFormat.JPEG });
  } catch {
    discardTemp(uri);
    throw new AttachmentError('That photo couldn’t be read. Try another one.', 'unreadable');
  }
  if (saved.uri !== uri) discardTemp(uri);
  const size = sizeOf(saved.uri);
  if (size > MAX_FILE_BYTES) {
    discardTemp(saved.uri);
    throw new AttachmentError('That photo is too large. Try another one.', 'too-large');
  }
  return { uri: saved.uri, name: photoName(now), kind: 'image', mimeType: 'image/jpeg', size };
}
