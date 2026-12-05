import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Subscription } from '@/src/features/subscriptions/types';
import { buildIcs } from './ics';

/**
 * Write the next months of charges to an .ics file and open the share sheet.
 * Returns 'empty' (and shares nothing) when no charge is coming up.
 */
export async function shareCalendar(
  subs: Subscription[],
  now: Date = new Date()
): Promise<'shared' | 'empty'> {
  const ics = buildIcs(subs, now);
  if (!ics.includes('BEGIN:VEVENT')) return 'empty';
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
  const file = new File(Paths.cache, `recurr-charges-${now.toISOString().slice(0, 10)}.ics`);
  await file.write(ics);
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/calendar',
      dialogTitle: 'Add charges to calendar',
    });
  } finally {
    try {
      await file.delete();
    } catch {
      // The OS clears the cache eventually.
    }
  }
  return 'shared';
}
