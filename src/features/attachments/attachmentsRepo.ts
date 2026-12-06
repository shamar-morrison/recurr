import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';

import { firestore, getFirebaseStorage } from '@/src/lib/firebase';
import type { Attachment, PickedFile } from './types';

const attachmentsOf = (uid: string) => collection(firestore, 'users', uid, 'attachments');
const fileOf = (path: string) => storageRef(getFirebaseStorage(), path);

/** A stored record, or null if it's missing anything the app relies on. */
export function readAttachment(id: string, raw: unknown): Attachment | null {
  const r = (raw ?? {}) as Partial<Attachment>;
  if (
    typeof r.subscriptionId !== 'string' ||
    typeof r.path !== 'string' ||
    (r.kind !== 'image' && r.kind !== 'pdf')
  )
    return null;
  return {
    id,
    subscriptionId: r.subscriptionId,
    ...(typeof r.chargeDate === 'string' && { chargeDate: r.chargeDate }),
    name: typeof r.name === 'string' && r.name ? r.name : 'File',
    kind: r.kind,
    mimeType: typeof r.mimeType === 'string' ? r.mimeType : '',
    size: typeof r.size === 'number' ? r.size : 0,
    path: r.path,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0,
  };
}

/** A subscription's files, newest first. */
export async function listAttachments(uid: string, subscriptionId: string): Promise<Attachment[]> {
  const snap = await getDocs(
    query(attachmentsOf(uid), where('subscriptionId', '==', subscriptionId))
  );
  return snap.docs
    .map((d) => readAttachment(d.id, d.data()))
    .filter((a): a is Attachment => a !== null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

type UploadOptions = {
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

/**
 * Uploads the file, then records it. If the record can't be saved, the
 * uploaded file is removed so nothing is left that the app can't show.
 */
export async function uploadAttachment(
  uid: string,
  target: { subscriptionId: string; chargeDate?: string },
  file: PickedFile,
  { onProgress, signal }: UploadOptions = {}
): Promise<Attachment> {
  const record = doc(attachmentsOf(uid));
  const path = `users/${uid}/attachments/${record.id}.${file.kind === 'pdf' ? 'pdf' : 'jpg'}`;
  const object = fileOf(path);

  const blob = await (await fetch(file.uri)).blob();
  try {
    const task = uploadBytesResumable(object, blob, { contentType: file.mimeType });
    if (signal?.aborted) task.cancel();
    signal?.addEventListener('abort', () => task.cancel());
    task.on('state_changed', (s) => {
      if (s.totalBytes > 0) onProgress?.(s.bytesTransferred / s.totalBytes);
    });
    await task;
  } finally {
    (blob as Blob & { close?: () => void }).close?.();
  }

  const attachment: Attachment = {
    id: record.id,
    subscriptionId: target.subscriptionId,
    ...(target.chargeDate && { chargeDate: target.chargeDate }),
    name: file.name,
    kind: file.kind,
    mimeType: file.mimeType,
    size: file.size,
    path,
    createdAt: Date.now(),
  };
  // A cancel after the transfer finished still means "don't keep it".
  const cancelled = () => ({ code: 'storage/canceled' });
  if (signal?.aborted) {
    await deleteObject(object).catch(() => {});
    throw cancelled();
  }
  const { id: _id, ...fields } = attachment;
  try {
    await setDoc(record, fields);
  } catch (error) {
    await deleteObject(object).catch(() => {});
    throw error;
  }
  if (signal?.aborted) {
    // Record first: if that fails, the file stays with it and the upload is
    // simply kept, rather than leaving a record whose file is gone.
    try {
      await deleteDoc(record);
    } catch {
      return attachment;
    }
    await deleteObject(object).catch(() => {});
    throw cancelled();
  }
  return attachment;
}

/** Removes the file, then its record, so a failure never hides a file that's still stored. */
export async function deleteAttachment(uid: string, attachment: Attachment): Promise<void> {
  try {
    await deleteObject(fileOf(attachment.path));
  } catch (error) {
    if ((error as { code?: string })?.code !== 'storage/object-not-found') throw error;
  }
  await deleteDoc(doc(attachmentsOf(uid), attachment.id));
}

/** Best effort, when a subscription is deleted: a failure leaves an unused file behind. */
export async function deleteSubscriptionAttachments(
  uid: string,
  subscriptionId: string
): Promise<void> {
  const all = await listAttachments(uid, subscriptionId);
  await Promise.allSettled(all.map((a) => deleteAttachment(uid, a)));
}

/** A link to the file, fetched when it's opened rather than stored. */
export function attachmentUrl(attachment: Attachment): Promise<string> {
  return getDownloadURL(fileOf(attachment.path));
}
