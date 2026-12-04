import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  runTransaction,
} from 'firebase/firestore';
import * as Notifications from 'expo-notifications';
import { firestore, getFirebaseAuth, isFirebaseConfigured } from '@/src/lib/firebase';
import { listForBackup } from '@/src/features/subscriptions/subscriptionsRepo';
import type { Subscription } from '@/src/features/subscriptions/types';
import {
  cancelNotification,
  hasUpcomingReminder,
  scheduleSubscriptionReminder,
  withSubscriptionQueue,
} from '@/src/features/notifications/notificationService';
import { toListItem } from '@/src/features/subscriptions/subscriptionsUtils';
import { shortKey, type Candidate } from './preview';
import type { Destination } from './restore';

function check(uid: string) {
  if (!isFirebaseConfigured() || getFirebaseAuth().currentUser?.uid !== uid)
    throw new Error('Sign in to the same account to restore.');
}
const guard = (uid: string) => doc(firestore, 'users', uid, 'restoreState', 'csv');
export async function readDestination(uid: string): Promise<Destination> {
  check(uid);
  // Read before enumeration: simultaneous imports cannot commit against the
  // same verified capacity. A changed revision requires a fresh preview.
  const version = await getDocFromServer(guard(uid));
  const [subscriptions, categories] = await Promise.all([
    listForBackup(uid),
    getDocsFromServer(collection(firestore, 'users', uid, 'categories')),
  ]);
  check(uid);
  return {
    subscriptions,
    categories: categories.docs.map((d) => String(d.data().name)),
    revision: version.data()?.revision ?? 0,
  };
}
export async function insertRestored(uid: string, rows: Candidate[], revision: number) {
  check(uid);
  const revisionRef = guard(uid);
  const subs = rows.map((r) => doc(firestore, 'users', uid, 'subscriptions', r.sub.id));
  const names = Array.from(
    new Set(rows.map((r) => r.createCategory).filter((s): s is string => !!s))
  );
  const cats = names.map((name) =>
    doc(firestore, 'users', uid, 'categories', `csv_${shortKey(name.toLowerCase())}`)
  );
  await runTransaction(firestore, async (tx) => {
    check(uid);
    const [state, ...snapshots] = await Promise.all(
      [revisionRef, ...subs, ...cats].map((ref) => tx.get(ref))
    );
    if (
      (state.data()?.revision ?? 0) !== revision ||
      snapshots.slice(0, subs.length).some((d) => d.exists())
    )
      throw new Error('Another write changed the destination. Review the file again.');
    check(uid);
    cats.forEach((ref, i) => {
      const d = snapshots[subs.length + i];
      if (d.exists() && d.data()?.name !== names[i])
        throw new Error('Category changed. Refresh the preview.');
      if (!d.exists()) tx.set(ref, { name: names[i], color: '#059669', createdAt: Date.now() });
    });
    rows.forEach(({ sub }, i) => {
      const { id: _id, userId: _uid, pendingSync: _pending, ...data } = sub;
      tx.set(subs[i], {
        ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)),
        notificationId: null,
        snoozedUntil: null,
      });
    });
    tx.set(revisionRef, { revision: revision + 1 });
  });
}

/** Only patch the notification handle. Recover a device request left by an
 * interrupted attempt rather than scheduling it twice; never rewrite a row. */
export async function restoreReminder(uid: string, sub: Subscription) {
  await withSubscriptionQueue(sub.id, async () => {
    check(uid);
    const ref = doc(firestore, 'users', uid, 'subscriptions', sub.id);
    const snap = await getDocFromServer(ref);
    if (!snap.exists()) return;
    const fresh = { ...snap.data(), id: sub.id, userId: uid } as Subscription;
    if (
      !fresh.reminderDays ||
      fresh.cancelledAt ||
      fresh.isArchived ||
      fresh.snoozedUntil ||
      !toListItem(fresh).hasUpcomingCharge
    )
      return;
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    const live = pending.find(
      (n) =>
        n.content.data?.subscriptionId === fresh.id &&
        n.content.data?.userId === uid &&
        n.content.data?.type === 'billing_reminder'
    );
    if (live && live.identifier === fresh.notificationId) return;
    if (!live && !(await hasUpcomingReminder(fresh, fresh.reminderDays, fresh.reminderHour ?? 12)))
      return;
    check(uid);
    const id =
      live?.identifier ??
      (await scheduleSubscriptionReminder(fresh, fresh.reminderDays, fresh.reminderHour ?? 12));
    if (!id) throw new Error('Reminder not scheduled. Check notification permissions.');
    try {
      await runTransaction(firestore, async (tx) => {
        check(uid);
        const current = await tx.get(ref);
        if (
          !current.exists() ||
          current.data().updatedAt !== fresh.updatedAt ||
          (current.data().notificationId ?? null) !== (fresh.notificationId ?? null)
        )
          throw new Error('Subscription changed. Retry reminder.');
        tx.update(ref, { notificationId: id });
      });
    } catch (e) {
      if (!live) await cancelNotification(id);
      throw e;
    }
  });
}
