import { Directory, File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';

import { attachmentUrl } from './attachmentsRepo';
import type { Attachment } from './types';

const FLAG_GRANT_READ_URI_PERMISSION = 1;
const pdfFolder = () => new Directory(Paths.cache, 'attachments');

/**
 * Downloads a PDF once (kept in the cache for next time) and opens it in the
 * phone's PDF viewer, or the share sheet if there's none. Resolves once the
 * file is ready to open.
 */
export async function openPdf(attachment: Attachment): Promise<void> {
  const folder = pdfFolder();
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, `${attachment.id}.pdf`);
  if (!file.exists) await File.downloadFileAsync(await attachmentUrl(attachment), file);

  // The viewer's result isn't needed, so don't wait for it to close.
  IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri,
    type: 'application/pdf',
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  }).catch(() => Sharing.shareAsync(file.uri, { mimeType: 'application/pdf' }).catch(() => {}));
}

/** On sign-out: the next person on this phone mustn't see these files. */
export async function clearAttachmentCache(): Promise<void> {
  try {
    const folder = pdfFolder();
    if (folder.exists) folder.delete();
  } catch {
    // Nothing more to do: the system clears the cache in time.
  }
  await Promise.all([Image.clearDiskCache(), Image.clearMemoryCache()]).catch(() => {});
}
