import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { deleteAttachment, listAttachments, uploadAttachment } from './attachmentsRepo';
import { AttachmentError, discardTemp, pickAttachment, type PickSource } from './pickAttachment';
import { attachmentsKey, MAX_ATTACHMENTS, type Attachment } from './types';

export { attachmentsKey };

/** An upload still in progress, shown as a placeholder row. */
export type PendingUpload = {
  key: string;
  name: string;
  chargeDate?: string;
  progress: number;
  cancel: () => void;
};

const isCanceled = (error: unknown) =>
  (error as { code?: string } | null)?.code === 'storage/canceled';

/**
 * A subscription's receipts and files: the list, uploads in progress, and
 * adding or deleting one. Anyone can see and delete their files; adding is
 * for Premium, which the screen checks first.
 */
export function useAttachments(subscriptionId: string) {
  const { user } = useAuth();
  const uid = user?.uid;
  const qc = useQueryClient();
  const key = attachmentsKey(uid, subscriptionId);
  const query = useQuery({
    queryKey: key,
    queryFn: () => listAttachments(uid!, subscriptionId),
    enabled: Boolean(uid && subscriptionId),
  });
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const picking = useRef(false);
  const attachments = query.data ?? [];

  const add = useCallback(
    async (source: PickSource, chargeDate?: string) => {
      if (!uid || picking.current) return;
      // Created offline and not synced yet: its id changes when it syncs, and
      // files can't follow, so wait for that (uploads need a connection anyway).
      if (subscriptionId.startsWith('local_')) {
        Alert.alert(
          'Still saving this subscription',
          'You can add files once it has synced. Check your connection and try again.'
        );
        return;
      }
      const loaded = qc.getQueryData<Attachment[]>(key);
      if (!loaded) {
        Alert.alert('Your files haven’t loaded yet', 'Check your connection and try again.');
        return;
      }
      const count = loaded.length + pending.length;
      if (count >= MAX_ATTACHMENTS) {
        Alert.alert(
          'No room for more files',
          `You can keep up to ${MAX_ATTACHMENTS} files with each subscription. Delete one to add another.`
        );
        return;
      }
      picking.current = true;
      let file;
      try {
        file = await pickAttachment(source);
      } catch (error) {
        if (error instanceof AttachmentError && error.code === 'camera-denied')
          Alert.alert('Camera access is off', error.message, [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open settings', onPress: () => void Linking.openSettings() },
          ]);
        else
          Alert.alert(
            'Couldn’t add that file',
            error instanceof AttachmentError ? error.message : 'Please try again.'
          );
        return;
      } finally {
        picking.current = false;
      }
      if (!file) return;

      const controller = new AbortController();
      const entry: PendingUpload = {
        key: `${Date.now()}-${Math.random()}`,
        name: file.name,
        chargeDate,
        progress: 0,
        cancel: () => controller.abort(),
      };
      const update = (change: Partial<PendingUpload> | null) =>
        setPending((list) =>
          change === null
            ? list.filter((p) => p.key !== entry.key)
            : list.map((p) => (p.key === entry.key ? { ...p, ...change } : p))
        );
      setPending((list) => [...list, entry]);
      try {
        const saved = await uploadAttachment(uid, { subscriptionId, chargeDate }, file, {
          signal: controller.signal,
          onProgress: (progress) => update({ progress }),
        });
        qc.setQueryData<Attachment[]>(key, (list) => [
          saved,
          ...(list ?? []).filter((a) => a.id !== saved.id),
        ]);
      } catch (error) {
        // A refresh during the cancel may have listed the record it removed.
        if (isCanceled(error)) void qc.invalidateQueries({ queryKey: key });
        else {
          console.warn('[attachments] upload failed', error);
          Alert.alert('Upload failed', 'Check your connection and try again.');
        }
      } finally {
        update(null);
        discardTemp(file.uri);
      }
    },
    // key is derived from uid and subscriptionId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uid, subscriptionId, qc, pending.length]
  );

  const remove = useCallback(
    async (attachment: Attachment) => {
      if (!uid) return;
      try {
        await deleteAttachment(uid, attachment);
        qc.setQueryData<Attachment[]>(key, (list) =>
          (list ?? []).filter((a) => a.id !== attachment.id)
        );
      } catch (error) {
        console.warn('[attachments] delete failed', error);
        Alert.alert('Couldn’t delete the file', 'Check your connection and try again.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uid, subscriptionId, qc]
  );

  return {
    attachments,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    pending,
    add,
    remove,
  };
}
