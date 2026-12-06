import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Subscription } from '@/src/features/subscriptions/types';
import { buildIcs } from './ics';
import { t } from '@/src/i18n';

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
  if (!(await Sharing.isAvailableAsync())) throw new Error(t('common.sharingUnavailable'));
  // One file, replaced by each export and never deleted: on Android the
  // receiving app may read it after the share sheet has already closed.
  const file = new File(Paths.cache, 'recurr-charges.ics');
  file.create({ overwrite: true });
  await file.write(ics);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/calendar',
    dialogTitle: t('calendar.export'),
  });
  return 'shared';
}
