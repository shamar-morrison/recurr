import type { Subscription } from '@/src/features/subscriptions/types';
import type { ParsedBackup } from './parseBackup';
import { previewBackup, remainingSlots, type Candidate } from './preview';

export type Destination = { subscriptions: Subscription[]; categories: string[]; revision: number };
export type RestoreStore = {
  account: () => string | undefined;
  limit: () => number;
  read: (uid: string) => Promise<Destination>;
  insert: (uid: string, rows: Candidate[], revision: number) => Promise<void>;
  reminder: (uid: string, sub: Subscription) => Promise<void>;
};
export type RestoreResult = {
  added: number;
  skipped: number;
  reminderFailures: Subscription[];
  stopped?: string;
};
const running = new Set<string>();
/** The subscription documents themselves are durable per-row checkpoints. Each
 * chunk is create-only and atomic with its categories; no whole-file rollback. */
export async function restoreSelection(
  store: RestoreStore,
  uid: string,
  parsed: ParsedBackup,
  approved: Candidate[],
  mappings: ReadonlyMap<string, string>,
  progress?: (n: number) => void
): Promise<RestoreResult> {
  if (running.has(uid)) throw new Error('A restore is already running.');
  if (parsed.needsDateOrder) throw new Error('Choose the date order first.');
  const selected = approved.filter(
    (r) => r.verdict === 'new' || r.verdict === 'possible duplicate'
  );
  const result: RestoreResult = { added: 0, skipped: 0, reminderFailures: [] };
  const check = () => {
    if (!uid || store.account() !== uid) throw new Error('Account changed. Reopen the preview.');
  };
  running.add(uid);
  try {
    for (let offset = 0; offset < selected.length; offset += 30) {
      check();
      const dest = await store.read(uid);
      check();
      const latest = new Map(
        previewBackup(parsed, dest.subscriptions, dest.categories, mappings).map((r) => [r.row, r])
      );
      const adds: Candidate[] = [];
      for (const previous of selected.slice(offset, offset + 30)) {
        const current = latest.get(previous.row);
        if (
          !current ||
          current.verdict === 'conflict' ||
          (current.verdict === 'possible duplicate' && previous.verdict !== current.verdict) ||
          current.sub.category !== previous.sub.category ||
          (current.createCategory && !previous.createCategory)
        )
          throw new Error('Destination changed. Review the file again.');
        if (current.verdict === 'identical') {
          result.skipped++;
          continue;
        }
        adds.push(current);
      }
      if (
        adds.filter((r) => r.sub.status !== 'Archived').length >
        remainingSlots(dest.subscriptions, store.limit())
      )
        throw new Error('Not enough subscription slots. Select fewer rows.');
      check();
      if (adds.length) await store.insert(uid, adds, dest.revision);
      result.added += adds.length;
      for (const { sub } of adds) {
        check();
        if (sub.status === 'Active' && !sub.cancelledAt && sub.reminderDays) {
          try {
            await store.reminder(uid, sub);
          } catch {
            result.reminderFailures.push(sub);
          }
        }
      }
      progress?.(result.added + result.skipped);
    }
  } catch (e) {
    result.stopped = e instanceof Error ? e.message : 'Restore interrupted.';
  } finally {
    running.delete(uid);
  }
  return result;
}
