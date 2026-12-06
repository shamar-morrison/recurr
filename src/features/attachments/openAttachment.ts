import { Directory, File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import { attachmentUrl } from './attachmentsRepo';
import type { Attachment } from './types';

const FLAG_GRANT_READ_URI_PERMISSION = 1;
const pdfFolder = () => new Directory(Paths.cache, 'attachments');
// Bumped on sign-out: a download still running for the previous account
// must not open, or stay, once someone else may be using the phone.
let session = 0;

/**
 * Downloads a PDF once (kept in the cache for next time) and opens it in the
 * phone's PDF viewer, or the share sheet if there's none. Resolves once the
 * file is ready to open.
 */
export async function openPdf(attachment: Attachment): Promise<void> {
  const started = session;
  const folder = pdfFolder();
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, `${attachment.id}.pdf`);
  const discard = () => {
    try {
      if (file.exists) file.delete();
    } catch {
      // Cleared with the cache in time anyway.
    }
  };
  if (!file.exists) {
    // Each open downloads to its own name, so a failed one never removes a
    // file another open finished, and a partial file is never reused.
    const part = new File(folder, `${attachment.id}.${Date.now()}.${Math.random()}.part`);
    try {
      await File.downloadFileAsync(await attachmentUrl(attachment), part);
      if (file.exists) part.delete();
      else part.move(file);
    } catch (error) {
      try {
        if (part.exists) part.delete();
      } catch {
        // Cleared with the cache in time anyway.
      }
      throw error;
    }
  }
  if (started !== session) return discard();

  // The viewer's result isn't needed, so don't wait for it to close.
  IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri,
    type: 'application/pdf',
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  })
    .catch(() => Sharing.shareAsync(file.uri, { mimeType: 'application/pdf' }))
    .catch(() =>
      Alert.alert('Couldn’t open the PDF', 'Install an app that opens PDFs, then try again.')
    );
}

/** On sign-out: the next person on this phone mustn't see these files. */
export async function clearAttachmentCache(): Promise<void> {
  session++;
  try {
    const folder = pdfFolder();
    if (folder.exists) folder.delete();
  } catch {
    // Nothing more to do: the system clears the cache in time.
  }
  await Promise.all([Image.clearDiskCache(), Image.clearMemoryCache()]).catch(() => {});
}
