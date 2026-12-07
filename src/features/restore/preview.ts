import { formatDate } from '@/src/constants/dateFormats';
import { DEFAULT_CATEGORIES, type Subscription } from '@/src/features/subscriptions/types';
import type { ImportRow, ParsedBackup } from './parseBackup';
import {
  displayTrialStart,
  displayEndDay,
  displayPriorEnd,
} from '@/src/features/subscriptions/billingCalendar';
import { serviceKey } from '@/src/features/duplicates/duplicates';
import { normalizeSplit } from '@/src/features/subscriptions/split';
import { t } from '@/src/i18n';

export type Verdict = 'new' | 'possible duplicate' | 'identical' | 'conflict';
export type Candidate = ImportRow & { verdict: Verdict; detail: string; createCategory?: string };
const norm = (s: string) => s.trim().toLowerCase();
const destinationId = (id: string) => (id.startsWith('local_') ? `csv_${id}` : id);
// Track conflicting alias claims explicitly rather than letting the last row win.
function claim(owners: Map<string, string | null>, key: string, id: string) {
  owners.set(key, owners.has(key) && owners.get(key) !== id ? null : id);
}
const day = (n?: number | null) => (n == null ? null : formatDate(new Date(n), 'YYYY-MM-DD'));

/** Compare portable fields only: a pending sync flag, device ID or later
 * updatedAt must never turn a successful retry into a conflict. */
function comparable(s: Subscription, legacy: boolean) {
  return {
    service: s.serviceName,
    category: s.category,
    amount: s.amount,
    currency: s.currency,
    cycle: s.billingCycle,
    billingDay: s.billingDay,
    start: s.billingStartDay ?? day(s.startDate),
    end: day(displayEndDay(s)?.getTime()),
    paymentMethod: s.paymentMethod || null,
    notes: s.notes || '',
    status: s.status,
    reminderDays: s.reminderDays ?? null,
    reminderHour: s.reminderHour ?? null,
    creationDay: s.creationDay ?? day(s.createdAt),
    trialStart: day(displayTrialStart(s)?.getTime()),
    trialEnd:
      s.trialEndsAt != null && s.trialEndsAt === s.startDate
        ? (s.billingStartDay ?? day(s.trialEndsAt))
        : day(s.trialEndsAt),
    cancelled: legacy ? day(s.cancelledAt) : (s.cancelledAt ?? null),
    originalTerm: day(displayPriorEnd(s)?.getTime()),
    prices: (s.priceHistory ?? []).map((p) => [p.amount, p.currency, day(p.until)]),
    split: normalizeSplit(s.split),
    gaps: (s.billingGaps ?? []).map((g) => [day(g.endedOn), day(g.resumedOn)]),
    payments: Object.keys(s.paymentLogs ?? {}).length
      ? Object.entries(s.paymentLogs!)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([due, l]) =>
            l.status === 'paid' ? [due, l.status, l.paidOn, l.amount, l.currency] : [due, l.status]
          )
      : undefined,
  };
}
// Compact deterministic document key. Equality is separately checked against
// the complete record, so a hash collision cannot overwrite another subscription.
export function shortKey(text: string) {
  let a = 2166136261,
    b = 5381;
  for (let n = 0; n < text.length; n++) {
    a = Math.imul(a ^ text.charCodeAt(n), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(n);
  }
  return (a >>> 0).toString(36) + '_' + (b >>> 0).toString(36);
}
export function remainingSlots(existing: Subscription[], limit: number) {
  return Math.max(
    0,
    limit - existing.filter((s) => s.status !== 'Archived' && !s.isArchived).length
  );
}
export function previewBackup(
  parsed: ParsedBackup,
  existing: Subscription[],
  customNames: string[],
  mappings: ReadonlyMap<string, string> = new Map()
): Candidate[] {
  const categories = new Map([...DEFAULT_CATEGORIES, ...customNames].map((c) => [norm(c), c]));
  const ids = new Map(existing.map((s) => [s.id, s]));
  const destinationOwners = new Map<string, string | null>();
  for (const s of existing) {
    claim(destinationOwners, destinationId(s.id), s.id);
    if (s.localOriginId) claim(destinationOwners, destinationId(s.localOriginId), s.id);
  }
  const names = new Set(existing.map((s) => serviceKey(s.serviceName)));
  const occurrences = new Map<string, number>(),
    counts = new Map<string, number>();
  const versions = new Map<string, Set<string>>();
  const invalidIds = new Set(
    parsed.errors.flatMap((e) => (e.sourceId ? [destinationId(e.sourceId)] : []))
  );
  const fileOwners = new Map<string, string | null>();
  const newCategories = new Map<string, string>();
  const entries = parsed.rows.map((row) => {
    const original = comparable(row.sub, row.legacy);
    // Unshared rows leave the split out, keeping the signature (and csv_sheet_
    // id) they had before shared costs. Comparisons below still include it.
    const { split: _split, ...unshared } = original;
    const fingerprint = original.split ? original : unshared;
    const signature = JSON.stringify(
      row.sub.localOriginId ? [fingerprint, row.sub.localOriginId] : fingerprint
    );
    let id = destinationId(row.sourceId);
    if (!id) {
      const n = occurrences.get(signature) ?? 0;
      occurrences.set(signature, n + 1);
      id = `csv_sheet_${shortKey(signature)}_${n}`;
    }
    claim(fileOwners, id, id);
    if (row.sub.localOriginId) claim(fileOwners, destinationId(row.sub.localOriginId), id);
    const category =
      mappings.get(row.sub.category) ??
      categories.get(norm(row.sub.category)) ??
      newCategories.get(norm(row.sub.category)) ??
      row.sub.category;
    newCategories.set(norm(category), category);
    const sub = { ...row.sub, id, category };
    if (!versions.has(id))
      counts.set(serviceKey(sub.serviceName), (counts.get(serviceKey(sub.serviceName)) ?? 0) + 1);
    const signatures = versions.get(id) ?? new Set();
    signatures.add(signature);
    versions.set(id, signatures);
    return { ...row, sub, createCategory: categories.has(norm(category)) ? undefined : category };
  });
  const seen = new Set<string>();
  return entries.map((row) => {
    const { id, serviceName } = row.sub;
    const verdict = (v: Verdict, detail: string): Candidate => ({ ...row, verdict: v, detail });
    const keys = row.sub.localOriginId ? [id, destinationId(row.sub.localOriginId)] : [id];
    if (
      versions.get(id)!.size > 1 ||
      keys.some((k) => invalidIds.has(k) || fileOwners.get(k) === null)
    )
      return verdict('conflict', t('restore.sameIdInFile'));
    if (seen.has(id)) return verdict('identical', t('restore.repeatedRow'));
    seen.add(id);
    const matches = new Set(
      keys.map((k) => destinationOwners.get(k)).filter((owner) => owner !== undefined)
    );
    if (matches.size > 1 || matches.has(null))
      return verdict('conflict', t('restore.idsMatchMany'));
    const owner = matches.values().next().value;
    const match = owner ? ids.get(owner) : undefined;
    if (match) {
      const left = Object.entries(comparable(match, row.legacy)),
        right = comparable(row.sub, row.legacy);
      const changed = left
        .filter(
          ([key, v]) => JSON.stringify(v) !== JSON.stringify(right[key as keyof typeof right])
        )
        .map(([key]) => key);
      return changed.length
        ? verdict('conflict', t('restore.idDiffers', { fields: changed.join(', ') }))
        : verdict('identical', t('restore.alreadyPresent'));
    }
    const key = serviceKey(serviceName);
    if (key && (names.has(key) || counts.get(key)! > 1))
      return verdict('possible duplicate', t('restore.sameName'));
    return verdict('new', t('restore.ready'));
  });
}
