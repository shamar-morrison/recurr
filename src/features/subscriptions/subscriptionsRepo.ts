import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';

import {
  PriceHistoryEntry,
  Subscription,
  SubscriptionInput,
} from '@/src/features/subscriptions/types';
import { firestore, getFirebaseAuth, isFirebaseConfigured } from '@/src/lib/firebase';
import {
  applyPaymentEdit,
  calendarDay,
  mergePaymentLogs,
  paymentDay,
  readPaymentLogs,
  type PaymentEdit,
} from './paymentDecisions';
import { isScheduledCharge, displacedPayment } from './subscriptionsUtils';
import { normalizeSplit } from './split';
import { validPin, displayEndDay, displayTrialStart, displayPriorEnd } from './billingCalendar';
import { t } from '@/src/i18n';

const STORAGE_KEY_PREFIX = 'subscriptions:v1:';

function storageKey(userId: string) {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

function nowMillis() {
  return Date.now();
}

/** Keep only well-formed entries, oldest first. Unknown input -> []. */
function normalizePriceHistory(raw: unknown): PriceHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (e): e is PriceHistoryEntry =>
        !!e &&
        typeof e === 'object' &&
        typeof (e as PriceHistoryEntry).amount === 'number' &&
        Number.isFinite((e as PriceHistoryEntry).amount) &&
        typeof (e as PriceHistoryEntry).currency === 'string' &&
        typeof (e as PriceHistoryEntry).until === 'number' &&
        Number.isFinite((e as PriceHistoryEntry).until)
    )
    .map((e) => ({ amount: e.amount, currency: e.currency, until: e.until }))
    .sort((a, b) => a.until - b.until);
}

function normalizeBillingGaps(raw: unknown): NonNullable<Subscription['billingGaps']> {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (g) =>
        g && Number.isFinite(g.endedOn) && Number.isFinite(g.resumedOn) && g.endedOn < g.resumedOn
    )
    .map(({ endedOn, resumedOn }) => ({ endedOn, resumedOn }))
    .sort((a, b) => a.endedOn - b.endedOn);
}

function normalizeSubscription(raw: unknown): Subscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Subscription> & { id?: unknown };

  if (typeof r.id !== 'string') return null;
  if (typeof r.userId !== 'string') return null;
  if (typeof r.serviceName !== 'string') return null;
  if (typeof r.category !== 'string') return null;
  if (typeof r.amount !== 'number') return null;
  if (typeof r.currency !== 'string') return null;
  if (typeof r.billingCycle !== 'string') return null;
  if (typeof r.billingDay !== 'number') return null;

  return {
    id: r.id,
    userId: r.userId,
    serviceName: r.serviceName,
    category: r.category as Subscription['category'],
    amount: r.amount,
    currency: r.currency,
    billingCycle: r.billingCycle as Subscription['billingCycle'],
    billingDay: r.billingDay,
    notes: typeof r.notes === 'string' ? r.notes : undefined,
    startDate: typeof r.startDate === 'number' ? r.startDate : undefined,
    billingStartDay: validPin(r.billingStartDay),
    billingEndDay: validPin(r.billingEndDay),
    trialStartDay: validPin(r.trialStartDay),
    endDayBeforeCancel: validPin(r.endDayBeforeCancel),
    endDate: typeof r.endDate === 'number' ? r.endDate : undefined,
    paymentMethod:
      typeof r.paymentMethod === 'string'
        ? (r.paymentMethod as Subscription['paymentMethod'])
        : undefined,
    isArchived: Boolean(r.isArchived),
    status: (r.status as Subscription['status']) ?? (r.isArchived ? 'Archived' : 'Active'),
    reminderDays: typeof r.reminderDays === 'number' ? r.reminderDays : null,
    reminderHour: typeof r.reminderHour === 'number' ? r.reminderHour : null,
    notificationId: typeof r.notificationId === 'string' ? r.notificationId : null,
    snoozedUntil: typeof r.snoozedUntil === 'number' ? r.snoozedUntil : null,
    trialStartedAt: typeof r.trialStartedAt === 'number' ? r.trialStartedAt : null,
    trialEndsAt: typeof r.trialEndsAt === 'number' ? r.trialEndsAt : null,
    priceHistory: normalizePriceHistory(r.priceHistory),
    paymentLogs: r.paymentLogs ? readPaymentLogs(r.paymentLogs) : undefined,
    split: normalizeSplit(r.split),
    billingGaps: normalizeBillingGaps(r.billingGaps),
    cancelledAt: typeof r.cancelledAt === 'number' ? r.cancelledAt : null,
    endDateBeforeCancel: typeof r.endDateBeforeCancel === 'number' ? r.endDateBeforeCancel : null,
    // Local-only flag (AsyncStorage cache). Never trust a remote value for this.
    pendingSync: r.pendingSync === true ? true : undefined,
    pendingScheduleChange:
      typeof r.pendingScheduleChange === 'boolean' ? r.pendingScheduleChange : undefined,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : nowMillis(),
    creationDay: r.creationDay,
    localOriginId: r.localOriginId,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : nowMillis(),
  };
}

async function readCache(userId: string) {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  const parsed: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error(t('subsErrors.invalidCache'));
  const rows: Subscription[] = [],
    invalid: unknown[] = [];
  for (const item of parsed) {
    try {
      const sub = normalizeSubscription(item);
      if (sub && sub.userId === userId) {
        rows.push(sub);
        continue;
      }
    } catch {
      /* Keep the original record below. */
    }
    invalid.push(item);
  }
  return { rows, invalid };
}
async function readLocal(userId: string) {
  return (await readCache(userId)).rows;
}

// Optional input to cloud reads only. Cache mutations and backups still require
// a fully readable account array, so they cannot replace a damaged root.
async function readForDisplay(userId: string) {
  return readLocal(userId).catch((): Subscription[] => []);
}

/** Only hold the account lock for the actual local read/modify/write, not
 * while waiting on Firestore or the notification scheduler. */
function mutateLocal(userId: string, change: (rows: Subscription[]) => Subscription[]) {
  return inLocalQueue(`cache/${userId}`, async () => {
    const { rows, invalid } = await readCache(userId);
    const next = change(rows);
    const ids = new Set(next.map((s) => s.id));
    if (
      invalid.some(
        (s) => s && typeof s === 'object' && 'id' in s && typeof s.id === 'string' && ids.has(s.id)
      )
    )
      throw new Error(t('subsErrors.damagedCache'));
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify([...next, ...invalid]));
    return next;
  });
}
function cacheRow(uid: string, sub: Subscription, previousId?: string) {
  return mutateLocal(uid, (rows) =>
    mergeLocal(previousId ? rows.filter((s) => s.id !== previousId) : rows, sub)
  );
}

function scheduleOf(sub: Subscription) {
  return {
    billingCycle: sub.billingCycle,
    billingDay: sub.billingDay,
    startDate: sub.startDate,
    endDate: sub.endDate,
    billingStartDay: sub.billingStartDay,
    billingEndDay: sub.billingEndDay,
    trialStartDay: sub.trialStartDay,
    endDayBeforeCancel: sub.endDayBeforeCancel,
    creationDay: sub.creationDay,
    trialStartedAt: sub.trialStartedAt,
    trialEndsAt: sub.trialEndsAt,
    billingGaps: sub.billingGaps,
    cancelledAt: sub.cancelledAt,
    endDateBeforeCancel: sub.endDateBeforeCancel,
  };
}

function mapDocToSubscription(
  id: string,
  userId: string,
  data: Record<string, unknown>
): Subscription {
  return {
    id,
    userId,
    serviceName: String(data.serviceName ?? ''),
    category: String(data.category ?? 'Other') as Subscription['category'],
    amount: typeof data.amount === 'number' ? data.amount : 0,
    currency: String(data.currency ?? 'USD'),
    billingCycle: String(data.billingCycle ?? 'Monthly') as Subscription['billingCycle'],
    billingDay: typeof data.billingDay === 'number' ? data.billingDay : 1,
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    startDate: typeof data.startDate === 'number' ? data.startDate : undefined,
    billingStartDay: validPin(data.billingStartDay),
    billingEndDay: validPin(data.billingEndDay),
    trialStartDay: validPin(data.trialStartDay),
    endDayBeforeCancel: validPin(data.endDayBeforeCancel),
    endDate: typeof data.endDate === 'number' ? data.endDate : undefined,
    paymentMethod:
      typeof data.paymentMethod === 'string'
        ? (data.paymentMethod as Subscription['paymentMethod'])
        : undefined,
    isArchived: Boolean(data.isArchived),
    status: (data.status as Subscription['status']) ?? (data.isArchived ? 'Archived' : 'Active'),
    reminderDays: typeof data.reminderDays === 'number' ? data.reminderDays : null,
    reminderHour: typeof data.reminderHour === 'number' ? data.reminderHour : null,
    notificationId: typeof data.notificationId === 'string' ? data.notificationId : null,
    snoozedUntil: typeof data.snoozedUntil === 'number' ? data.snoozedUntil : null,
    trialStartedAt: typeof data.trialStartedAt === 'number' ? data.trialStartedAt : null,
    trialEndsAt: typeof data.trialEndsAt === 'number' ? data.trialEndsAt : null,
    priceHistory: normalizePriceHistory(data.priceHistory),
    paymentLogs: data.paymentLogs ? readPaymentLogs(data.paymentLogs) : undefined,
    split: normalizeSplit(data.split),
    billingGaps: normalizeBillingGaps(data.billingGaps),
    cancelledAt: typeof data.cancelledAt === 'number' ? data.cancelledAt : null,
    endDateBeforeCancel:
      typeof data.endDateBeforeCancel === 'number' ? data.endDateBeforeCancel : null,
    createdAt: typeof data.createdAt === 'number' ? data.createdAt : nowMillis(),
    creationDay: typeof data.creationDay === 'string' ? data.creationDay : undefined,
    localOriginId: typeof data.localOriginId === 'string' ? data.localOriginId : undefined,
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : nowMillis(),
  };
}

/** Never replace the Home cache with archive-inclusive results. Remote failures
 * must surface: an incomplete cache isn't a verified backup/destination. */
export async function listForBackup(userId: string): Promise<Subscription[]> {
  if (!userId) throw new Error(t('subsErrors.signInFirst'));
  const raw = await AsyncStorage.getItem(storageKey(userId));
  const local: Subscription[] = (raw ? JSON.parse(raw) : []).map((item: unknown) => {
    const sub = normalizeSubscription(item);
    if (!sub || sub.userId !== userId) throw new Error(t('subsErrors.verifyLocal'));
    return sub;
  });
  if (!isFirebaseConfigured()) return local;
  const snap = await getDocsFromServer(collection(firestore, 'users', userId, 'subscriptions'));
  const rows = new Map(snap.docs.map((d) => [d.id, mapDocToSubscription(d.id, userId, d.data())]));
  const promoted = new Set(Array.from(rows.values(), (s) => s.localOriginId));
  for (const sub of local) {
    if (sub.id.startsWith('local_') && promoted.has(sub.id)) continue;
    if (sub.pendingSync || sub.id.startsWith('local_')) rows.set(sub.id, sub);
  }
  return Array.from(rows.values());
}

export async function listSubscriptions(userId: string): Promise<Subscription[]> {
  if (!userId) return [];

  // Queue refreshes separately from mutations: C must not mistake a cache
  // write from refresh B for a user edit, nor let a slower B replace C.
  return inLocalQueue(`refresh/${userId}`, () => refreshList(userId));
}

async function refreshList(userId: string): Promise<Subscription[]> {
  if (!isFirebaseConfigured()) {
    console.log('[subscriptions] Firebase not configured; using local store');
    const local = await readLocal(userId);
    return local
      .filter((s) => !s.isArchived)
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }

  try {
    console.log('[subscriptions] listSubscriptions from Firestore', { userId });
    const subsCol = collection(firestore, 'users', userId, 'subscriptions');

    const before = new Map((await readForDisplay(userId)).map((s) => [s.id, JSON.stringify(s)]));
    const q = query(
      subsCol,
      where('isArchived', '!=', true),
      orderBy('isArchived'),
      orderBy('updatedAt', 'desc')
    );

    const snap = await getDocs(q);
    const out: Subscription[] = [];
    const damaged = new Set<string>();
    for (const d of snap.docs) {
      try {
        out.push(mapDocToSubscription(d.id, userId, d.data()));
      } catch {
        damaged.add(d.id);
        console.warn('[subscriptions] skipping unreadable server record', d.id);
      }
    }

    // Don't clobber locally-newer rows whose Firestore write is still pending:
    // the server snapshot is stale for these, so keep the local version.
    const reconcile = (local: Subscription[]) => {
      const byId = new Map(out.map((s) => [s.id, s]));
      const currentIds = new Set(local.map((s) => s.id));
      for (const id of before.keys()) if (!currentIds.has(id)) byId.delete(id);
      for (const s of local)
        if (s.pendingSync || damaged.has(s.id) || before.get(s.id) !== JSON.stringify(s))
          byId.set(s.id, s);
      // A pending staged row may hold edits made after its create landed. Show
      // it instead of the cloud copy until retryPendingSyncs merges the two.
      for (const s of out)
        if (s.localOriginId)
          byId.delete(byId.get(s.localOriginId)?.pendingSync ? s.id : s.localOriginId);
      return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    };
    const merged = await mutateLocal(userId, reconcile).catch(() =>
      readLocal(userId)
        .then(reconcile)
        .catch(() => out)
    );
    return merged.filter((s) => !s.isArchived);
  } catch (e) {
    console.log('[subscriptions] listSubscriptions Firestore failed -> fallback local', e);
    const local = await readForDisplay(userId);
    return local
      .filter((s) => !s.isArchived)
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }
}

export async function getSubscription(
  userId: string,
  subscriptionId: string
): Promise<Subscription | null> {
  if (!userId || !subscriptionId) return null;

  if (!isFirebaseConfigured()) {
    const local = await readLocal(userId);
    return local.find((s) => s.id === subscriptionId) ?? null;
  }

  try {
    const d = await getDoc(doc(firestore, 'users', userId, 'subscriptions', subscriptionId));
    if (!d.exists()) {
      // No remote doc — may be an offline-created local_ row not yet synced.
      const localOnly = await readForDisplay(userId);
      return localOnly.find((s) => s.id === subscriptionId) ?? null;
    }

    const remote = mapDocToSubscription(d.id, userId, d.data() as Record<string, unknown>);
    // Prefer a locally-pending (newer, unsynced) version over stale server data.
    const local = await readForDisplay(userId);
    const pending = local.find((s) => s.id === subscriptionId && s.pendingSync === true);
    return pending ?? remote;
  } catch (e) {
    console.log('[subscriptions] getSubscription failed', e);
    // Fallback to local
    const local = await readForDisplay(userId);
    return local.find((s) => s.id === subscriptionId) ?? null;
  }
}

/**
 * Re-key notifications after a local_ row is assigned its real Firestore id.
 *
 * A reminder scheduled while the row was still local_ carries
 * data.subscriptionId = "local_xxx". After sync that id is dead: tray
 * actions on it would resolve to the ghost cache row and write a duplicate
 * remote doc. So, only on an actual local_ -> real-id transition, schedule
 * a replacement under the real id (snooze variant when a snooze is active,
 * regular reminder otherwise), cancel the dead-id notification afterwards
 * (schedule-before-cancel, so a failure leaves the original intact), and
 * fix up the just-created remote doc with the new notificationId.
 *
 * Returns the row to persist locally. Never throws — on any failure the
 * input `saved` is returned unchanged (ghost row is still dropped by the
 * caller, so a dead-id lookup cleanly misses afterwards).
 *
 * NOTE: dynamic import to avoid a module cycle (notificationService imports
 * this repo). Resolved at call time, when both modules are initialized.
 */
async function rekeySyncedRowNotifications(
  userId: string,
  realId: string,
  localSub: Subscription,
  saved: Subscription
): Promise<Subscription> {
  const hasLiveRef = (localSub.notificationId ?? null) !== null;
  const snoozeActive =
    typeof localSub.snoozedUntil === 'number' && localSub.snoozedUntil > Date.now();
  if (!hasLiveRef && !snoozeActive) return saved;

  const { cancelNotification, scheduleSubscriptionReminder, snoozeSubscriptionReminderUntil } =
    await import('@/src/features/notifications/notificationService');

  let notificationId: string | null = null;
  if (snoozeActive && typeof localSub.snoozedUntil === 'number') {
    const res = await snoozeSubscriptionReminderUntil(
      { ...saved, notificationId: null },
      localSub.snoozedUntil
    );
    notificationId = res.notificationId;
  } else if (typeof saved.reminderDays === 'number' && saved.reminderDays > 0) {
    notificationId = await scheduleSubscriptionReminder(
      { ...saved, notificationId: null },
      saved.reminderDays,
      saved.reminderHour ?? 12
    );
  } else {
    return saved;
  }

  if (!notificationId) {
    console.log('[subscriptions] rekey reschedule failed; keeping synced row as-is', {
      id: realId,
    });
    return saved;
  }

  if (localSub.notificationId) {
    await cancelNotification(localSub.notificationId);
  }

  // The remote doc was just created with the dead id — patch it in the same
  // upsert. If this patch fails, flag pending so a later sweep heals it.
  const now = nowMillis();
  try {
    await setDoc(
      doc(firestore, 'users', userId, 'subscriptions', realId),
      { notificationId, updatedAt: now },
      { merge: true }
    );
  } catch (e) {
    console.log('[subscriptions] rekey remote fix-up failed (pendingSync)', e);
    return { ...saved, notificationId, updatedAt: now, pendingSync: true };
  }
  return { ...saved, notificationId, updatedAt: now };
}

// Serialize local creates/promotions with edits to the same account's local rows.
const localWrites = new Map<string, Promise<unknown>>();
function inLocalQueue<T>(uid: string, work: () => Promise<T>): Promise<T> {
  const task = (localWrites.get(uid) ?? Promise.resolve()).catch(() => {}).then(work);
  localWrites.set(uid, task);
  return task.finally(() => {
    if (localWrites.get(uid) === task) localWrites.delete(uid);
  });
}
export function upsertSubscription(
  userId: string,
  input: SubscriptionInput
): Promise<Subscription> {
  return inLocalQueue(`row/${userId}/${input.id ?? 'create'}`, () => upsertRow(userId, input));
}

export function savePaymentDecision(
  uid: string,
  id: string,
  edit: PaymentEdit
): Promise<Subscription> {
  return inLocalQueue(`row/${uid}/${id}`, async () => {
    const configured = isFirebaseConfigured();
    function checkUser() {
      if (!uid || (configured && getFirebaseAuth().currentUser?.uid !== uid))
        throw new Error(t('subsErrors.sameAccount'));
    }
    checkUser();
    const rows = await readLocal(uid);
    const local = rows.find((s) => s.id === id) ?? rows.find((s) => s.localOriginId === id);
    const target = local?.id ?? id;
    const apply = (sub: Subscription) => {
      if (
        !sub.paymentLogs?.[edit.due] &&
        edit.next &&
        !isScheduledCharge(sub, calendarDay(edit.due))
      )
        throw new Error(t('subsErrors.chargeGone'));
      return {
        ...sub,
        billingStartDay: sub.startDate
          ? (sub.billingStartDay ?? paymentDay(new Date(sub.startDate)))
          : undefined,
        creationDay: sub.creationDay ?? paymentDay(new Date(sub.createdAt)),
        paymentLogs: applyPaymentEdit(sub.paymentLogs, edit),
      };
    };
    if (!configured || target.startsWith('local_')) {
      if (!local) throw new Error(t('subsErrors.gone'));
      checkUser();
      const next = await mutateLocal(uid, (current) => {
        const row = current.find((s) => s.id === target);
        if (!row) throw new Error(t('subsErrors.gone'));
        return mergeLocal(current, apply(row));
      });
      return next.find((s) => s.id === target)!;
    }
    if (local?.pendingSync) throw new Error(t('subsErrors.syncFirst'));
    const ref = doc(firestore, 'users', uid, 'subscriptions', target);
    const saved = await runTransaction(firestore, async (tx) => {
      checkUser();
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error(t('subsErrors.gone'));
      const sub = mapDocToSubscription(target, uid, snap.data());
      const result = apply(sub);
      if (result.paymentLogs !== sub.paymentLogs)
        tx.update(ref, {
          creationDay: result.creationDay,
          ...(result.billingStartDay && { billingStartDay: result.billingStartDay }),
          [`paymentLogs.${edit.due}`]: result.paymentLogs[edit.due] ?? deleteField(),
        });
      return result;
    });
    await cacheRow(uid, saved).catch(() =>
      console.warn('[subscriptions] payment saved remotely; cache refresh needed')
    );
    return saved;
  });
}

async function upsertRow(userId: string, input: SubscriptionInput): Promise<Subscription> {
  const now = nowMillis();
  const local = await readLocal(userId);
  let existing = local.find((s) => s.id === input.id);
  let existingCreatedAt = existing?.createdAt;

  // Fallback: If not in local but is an existing remote ID, fetch from Firestore to preserve createdAt
  if (!existingCreatedAt && input.id && !input.id.startsWith('local_') && isFirebaseConfigured()) {
    try {
      const snap = await getDoc(doc(firestore, 'users', userId, 'subscriptions', input.id));
      if (snap.exists()) {
        const data = snap.data();
        existing = mapDocToSubscription(snap.id, userId, data);
        if (typeof data.createdAt === 'number') {
          existingCreatedAt = data.createdAt;
        }
      }
    } catch (e) {
      console.log('[subscriptions] failed to fetch existing createdAt', e);
    }
  }

  const sub: Subscription = {
    id: input.id ?? `local_${now}_${Math.random().toString(16).slice(2)}`,
    userId,
    serviceName: input.serviceName,
    category: input.category,
    amount: input.amount,
    currency: input.currency,
    billingCycle: input.billingCycle,
    billingDay: input.billingDay,
    notes: input.notes,
    startDate: input.startDate,
    billingStartDay: input.startDate
      ? ((existing?.startDate === input.startDate ? existing.billingStartDay : undefined) ??
        paymentDay(new Date(input.startDate)))
      : undefined,
    endDate: input.endDate,
    paymentMethod: input.paymentMethod,
    isArchived: Boolean(input.isArchived),
    status: input.status ?? (input.isArchived ? 'Archived' : 'Active'),
    reminderDays: input.reminderDays ?? null,
    reminderHour: input.reminderHour ?? null,
    notificationId: input.notificationId ?? null,
    snoozedUntil: input.snoozedUntil ?? null,
    trialStartedAt: input.trialStartedAt ?? null,
    trialEndsAt: input.trialEndsAt ?? null,
    priceHistory: normalizePriceHistory(input.priceHistory),
    // Ordinary subscription edits never replace the remote occurrence map.
    paymentLogs: existing?.paymentLogs ?? input.paymentLogs,
    split: normalizeSplit(input.split),
    billingGaps: normalizeBillingGaps(input.billingGaps),
    cancelledAt: input.cancelledAt ?? null,
    endDateBeforeCancel: input.endDateBeforeCancel ?? null,
    // Optimistic: cleared below on Firestore success, set on Firestore failure.
    // Never sent to Firestore (see payloads below).
    pendingSync: undefined,
    createdAt: (input as Partial<Subscription>).createdAt ?? existingCreatedAt ?? now,
    creationDay: input.creationDay ?? existing?.creationDay,
    localOriginId: input.localOriginId ?? existing?.localOriginId,
    updatedAt: now,
  };

  if (input.preserveSchedule && existing) Object.assign(sub, scheduleOf(existing));
  const pinned = (
    ts: number | null | undefined,
    oldTs: number | null | undefined,
    oldDay: Date | undefined
  ) => (ts == null ? undefined : paymentDay(ts === oldTs && oldDay ? oldDay : new Date(ts)));
  sub.billingEndDay = pinned(sub.endDate, existing?.endDate, existing && displayEndDay(existing));
  sub.trialStartDay = pinned(
    sub.trialStartedAt,
    existing?.trialStartedAt,
    existing && displayTrialStart(existing)
  );
  sub.endDayBeforeCancel = pinned(
    sub.endDateBeforeCancel,
    existing?.endDateBeforeCancel,
    existing && displayPriorEnd(existing)
  );
  if (existing?.endDate != null && sub.cancelledAt && sub.endDateBeforeCancel === existing.endDate)
    sub.endDayBeforeCancel = paymentDay(displayEndDay(existing)!);
  if (
    existing?.endDateBeforeCancel != null &&
    !sub.cancelledAt &&
    sub.endDate === existing.endDateBeforeCancel
  )
    sub.billingEndDay = paymentDay(displayPriorEnd(existing)!);
  const scheduleChanged =
    !input.preserveSchedule &&
    (!existing ||
      existing.startDate !== sub.startDate ||
      existing.billingCycle !== sub.billingCycle ||
      existing.billingDay !== sub.billingDay ||
      existing.endDate !== sub.endDate ||
      (existing.cancelledAt ?? null) !== sub.cancelledAt ||
      (existing.endDateBeforeCancel ?? null) !== sub.endDateBeforeCancel ||
      (existing.trialEndsAt ?? null) !== sub.trialEndsAt ||
      (existing.trialStartedAt ?? null) !== sub.trialStartedAt ||
      JSON.stringify(existing.billingGaps ?? []) !== JSON.stringify(sub.billingGaps ?? []));
  const writeSchedule =
    scheduleChanged || (existing?.pendingSync === true && existing.pendingScheduleChange !== false);
  const localOnly = !isFirebaseConfigured() || sub.id.startsWith('local_');
  if (scheduleChanged && localOnly) {
    const displaced = displacedPayment(sub);
    if (displaced) throw new Error(t('subsErrors.scheduleConflict', { date: displaced }));
  }
  if (localOnly)
    await cacheRow(
      userId,
      isFirebaseConfigured()
        ? { ...sub, pendingSync: true, pendingScheduleChange: writeSchedule }
        : sub
    );

  if (!isFirebaseConfigured()) {
    console.log('[subscriptions] upsertSubscription local-only', { userId, id: sub.id });
    return sub;
  }

  let committed: Subscription;
  try {
    console.log('[subscriptions] upsertSubscription Firestore', { userId, id: sub.id });
    const isLocal = sub.id.startsWith('local_');

    if (isLocal) {
      // Stable across restarts even if the app lost power between committing
      // the create and replacing the staged local row in AsyncStorage.
      const docRef = doc(firestore, 'users', userId, 'subscriptions', `synced_${sub.id}`);
      const fields = {
        serviceName: sub.serviceName,
        category: sub.category,
        amount: sub.amount,
        currency: sub.currency,
        billingCycle: sub.billingCycle,
        billingDay: sub.billingDay,
        notes: sub.notes ?? null,
        startDate: sub.startDate ?? null,
        ...(sub.billingStartDay && { billingStartDay: sub.billingStartDay }),
        ...(sub.billingEndDay && { billingEndDay: sub.billingEndDay }),
        ...(sub.trialStartDay && { trialStartDay: sub.trialStartDay }),
        ...(sub.endDayBeforeCancel && { endDayBeforeCancel: sub.endDayBeforeCancel }),
        ...(sub.endDate !== undefined && { endDate: sub.endDate }),
        paymentMethod: sub.paymentMethod ?? null,
        isArchived: sub.status === 'Archived',
        status: sub.status,
        reminderDays: sub.reminderDays ?? null,
        reminderHour: sub.reminderHour ?? null,
        notificationId: sub.notificationId ?? null,
        snoozedUntil: sub.snoozedUntil ?? null,
        trialStartedAt: sub.trialStartedAt ?? null,
        trialEndsAt: sub.trialEndsAt ?? null,
        priceHistory: sub.priceHistory ?? [],
        split: sub.split ?? null,
        billingGaps: sub.billingGaps ?? [],
        cancelledAt: sub.cancelledAt ?? null,
        endDateBeforeCancel: sub.endDateBeforeCancel ?? null,
        createdAt: sub.createdAt,
        localOriginId: sub.id,
        ...(sub.paymentLogs && { paymentLogs: sub.paymentLogs }),
        ...(sub.creationDay && { creationDay: sub.creationDay }),
        updatedAt: now,
      };
      const prior = await runTransaction(firestore, async (tx) => {
        const snap = await tx.get(docRef);
        // The staged row's logs as last written to the cloud, so a retry can tell
        // an undo on either copy from a log the other copy never had.
        const stagedLogs = sub.paymentLogs ?? {};
        if (!snap.exists()) {
          tx.set(docRef, { ...fields, stagedLogs });
          return null;
        }
        const data = snap.data();
        if (data.localOriginId !== sub.id)
          throw new PromotionConflict(t('subsErrors.identityConflict'));
        // An earlier create landed but its cache write did not, so this row may
        // have changed since. Apply it, merging logs changed on either copy.
        // The committed reminder handle is the live one: the staged row may
        // still hold the handle that create replaced.
        const fresh = mapDocToSubscription(docRef.id, userId, data);
        const base = data.stagedLogs ? readPaymentLogs(data.stagedLogs) : {};
        const paymentLogs = mergePaymentLogs(base, stagedLogs, fresh.paymentLogs ?? {});
        const displaced = displacedPayment({ ...sub, paymentLogs });
        if (displaced)
          throw new PromotionConflict(t('subsErrors.scheduleConflict', { date: displaced }));
        const notificationId = fresh.notificationId ?? null;
        // If this cache write fails too, the staged row still holds these logs.
        tx.set(docRef, { ...fields, stagedLogs, paymentLogs, notificationId });
        return {
          ...sub,
          localOriginId: sub.id,
          id: docRef.id,
          updatedAt: now,
          paymentLogs,
          notificationId,
        };
      });

      const saved: Subscription = { ...sub, localOriginId: sub.id, id: docRef.id, updatedAt: now };
      // local_ -> real-id transition: re-key notifications to the real id
      // and drop the ghost row (see rekeySyncedRowNotifications).
      let finalSaved = prior ?? saved;
      if (!prior) {
        try {
          finalSaved = await rekeySyncedRowNotifications(userId, docRef.id, sub, saved);
        } catch (e) {
          console.log('[subscriptions] rekey after sync failed, keeping synced row', e);
        }
      }
      committed = finalSaved;
    } else {
      const ref = doc(firestore, 'users', userId, 'subscriptions', sub.id);
      const fields = {
        serviceName: sub.serviceName,
        category: sub.category,
        amount: sub.amount,
        currency: sub.currency,
        notes: sub.notes ?? null,
        paymentMethod: sub.paymentMethod ?? null,
        isArchived: sub.status === 'Archived',
        status: sub.status,
        reminderDays: sub.reminderDays ?? null,
        reminderHour: sub.reminderHour ?? null,
        notificationId: sub.notificationId ?? null,
        snoozedUntil: sub.snoozedUntil ?? null,
        priceHistory: sub.priceHistory ?? [],
        split: sub.split ?? null,
        updatedAt: now,
      };
      // A different device may have logged a charge since this editor opened.
      // Check inside the same transaction as the schedule change.
      committed = await runTransaction(firestore, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new ScheduleConflict(null, t('subsErrors.deleted'));
        const fresh = mapDocToSubscription(sub.id, userId, snap.data());
        const displaced =
          writeSchedule && displacedPayment({ ...sub, paymentLogs: fresh.paymentLogs });
        if (displaced)
          throw new ScheduleConflict(fresh, t('subsErrors.scheduleConflict', { date: displaced }));
        const schedule = scheduleOf(writeSchedule ? sub : fresh);
        if (writeSchedule) {
          schedule.creationDay ??= fresh.creationDay ?? paymentDay(new Date(fresh.createdAt));
          tx.set(
            ref,
            {
              ...fields,
              ...schedule,
              startDate: sub.startDate ?? null,
              endDate: sub.endDate ?? deleteField(),
              billingStartDay: sub.billingStartDay ?? deleteField(),
              billingEndDay: sub.billingEndDay ?? deleteField(),
              trialStartDay: sub.trialStartDay ?? deleteField(),
              endDayBeforeCancel: sub.endDayBeforeCancel ?? deleteField(),
            },
            { merge: true }
          );
        } else tx.set(ref, fields, { merge: true });
        return { ...sub, ...schedule, paymentLogs: fresh.paymentLogs };
      });
    }
  } catch (e) {
    if (e instanceof PromotionConflict) throw e;
    if (e instanceof ScheduleConflict) {
      await mutateLocal(userId, (rows) =>
        e.fresh ? mergeLocal(rows, e.fresh) : rows.filter((s) => s.id !== sub.id)
      );
      throw e;
    }
    // Firestore write failed but the local cache already has the new data.
    // Flag it pending (surfaced to callers via the return value) so a later
    // listSubscriptions fetch won't clobber it with stale server data.
    // The next successful upsert of this subscription clears the flag.
    console.log('[subscriptions] upsertSubscription Firestore failed (local kept, pendingSync)', e);
    if (!localOnly && writeSchedule && displacedPayment(sub))
      throw new Error(t('subsErrors.connectToVerify'));
    const pending: Subscription = {
      ...sub,
      pendingSync: true,
      pendingScheduleChange: writeSchedule,
    };
    await cacheRow(userId, pending);
    return pending;
  }
  // A cache error after successful promotion is not a failed cloud create.
  await cacheRow(userId, committed, sub.id === committed.id ? undefined : sub.id).catch(() =>
    console.warn('[subscriptions] subscription saved remotely; cache refresh needed', committed.id)
  );
  return committed;
}

/** Attach a replacement only to the exact save it was scheduled for. A snooze
 * or another edit may have landed while the permission prompt was open. */
export function replaceSavedReminder(saved: Subscription, notificationId: string | null) {
  const { userId, id } = saved;
  const today = paymentDay(new Date());
  const verify = (
    row:
      | {
          updatedAt?: number;
          notificationId?: string | null;
          paymentLogs?: Subscription['paymentLogs'];
        }
      | undefined
  ) => {
    if (
      !row ||
      row.updatedAt !== saved.updatedAt ||
      (row.notificationId ?? null) !== (saved.notificationId ?? null) ||
      Boolean(row.paymentLogs?.[today]) !== Boolean(saved.paymentLogs?.[today])
    )
      throw new Error(t('subsErrors.reminderChanged'));
  };
  return inLocalQueue(`row/${userId}/${id}`, async () => {
    const cloud = isFirebaseConfigured() && !id.startsWith('local_') && !saved.pendingSync;
    if (cloud) {
      const ref = doc(firestore, 'users', userId, 'subscriptions', id);
      await runTransaction(firestore, async (tx) => {
        const snap = await tx.get(ref);
        verify(snap.data());
        tx.update(ref, { notificationId });
      });
    }
    await mutateLocal(userId, (rows) => {
      const row = rows.find((s) => s.id === id);
      if (cloud && row?.notificationId === notificationId) return rows;
      verify(row);
      return mergeLocal(rows, { ...row!, notificationId });
    }).catch((e) => {
      if (!cloud) throw e;
      console.warn('[subscriptions] reminder saved remotely; cache refresh needed');
    });
  });
}

class PromotionConflict extends Error {}
class ScheduleConflict extends Error {
  constructor(
    readonly fresh: Subscription | null,
    message: string
  ) {
    super(message);
  }
}

/**
 * Retry Firestore writes for rows still flagged pendingSync (e.g. an offline
 * snooze). Fire-and-forget safe: never throws, no UI — rows that fail again
 * simply stay flagged for the next attempt.
 *
 * Guarded per id (same pattern as withSnoozeLock): the sweep runs on every
 * refetch, so overlapping sweeps must not upsert the same row concurrently.
 */
const retryInflight = new Set<string>();

export async function retryPendingSyncs(
  userId: string,
  subs: Subscription[]
): Promise<{ originalId: string; subscription: Subscription }[]> {
  const pending = subs.filter(
    (s) => s.pendingSync === true && !retryInflight.has(`${userId}/${s.id}`)
  );
  if (pending.length === 0) return [];
  console.log('[subscriptions] retryPendingSyncs', { count: pending.length });
  const settled = await Promise.allSettled(
    pending.map(async (s) => {
      const key = `${userId}/${s.id}`;
      if (retryInflight.has(key)) return null;
      retryInflight.add(key);
      try {
        // The snapshot may be stale (an edit may have landed after the sweep
        // listed it). Only retry when this is still the current local version
        // still flagged pending — otherwise skip rather than clobber newer
        // data (or resurrect a deleted row) with a stale write.
        return await inLocalQueue(`row/${userId}/${s.id}`, async () => {
          const current = (await readLocal(userId)).find((row) => row.id === s.id);
          if (
            !current ||
            current.pendingSync !== true ||
            (current.updatedAt ?? 0) !== (s.updatedAt ?? 0)
          ) {
            console.log('[subscriptions] retryPendingSyncs skipping stale snapshot', { id: s.id });
            return null;
          }
          const synced = await upsertRow(userId, {
            ...current,
            preserveSchedule: current.pendingScheduleChange === false,
          });
          return { originalId: s.id, subscription: synced };
        });
      } finally {
        retryInflight.delete(key);
      }
    })
  );
  return settled
    .filter(
      (r): r is PromiseFulfilledResult<{ originalId: string; subscription: Subscription } | null> =>
        r.status === 'fulfilled'
    )
    .map((r) => r.value)
    .filter((v): v is { originalId: string; subscription: Subscription } => v !== null);
}

export async function deleteSubscription(userId: string, subscriptionId: string): Promise<void> {
  return inLocalQueue(`row/${userId}/${subscriptionId}`, () => deleteRow(userId, subscriptionId));
}
async function deleteRow(userId: string, subscriptionId: string): Promise<void> {
  console.log('[subscriptions] deleteSubscription', { userId, subscriptionId });

  await mutateLocal(userId, (rows) => rows.filter((s) => s.id !== subscriptionId));

  if (!isFirebaseConfigured()) return;

  try {
    await deleteDoc(doc(firestore, 'users', userId, 'subscriptions', subscriptionId));
  } catch (e) {
    console.log('[subscriptions] deleteSubscription Firestore failed', e);
  }
}

function mergeLocal(prev: Subscription[], next: Subscription): Subscription[] {
  const copy = [...prev];
  const idx = copy.findIndex((s) => s.id === next.id);
  if (idx >= 0) {
    copy[idx] = next;
    return copy;
  }
  return [next, ...copy];
}
