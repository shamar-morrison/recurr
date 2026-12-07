import { chargesBetween } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';
import { getBillingCycleLabel } from '@/src/utils/billingCycle';
import { priceWithShare } from '@/src/features/subscriptions/split';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

/** How far ahead an export reaches. */
export const EXPORT_MONTHS = 12;

/** RFC 5545 TEXT escaping: backslash, semicolon, comma and newlines. */
export function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

const utf8Length = (codePoint: number) =>
  codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;

/**
 * Fold a content line at 75 octets (RFC 5545 §3.1). Continuation lines start
 * with a space. Splits only between code points, so multi-byte characters
 * (accents, emoji) are never cut in half.
 */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const char of line) {
    const size = utf8Length(char.codePointAt(0)!);
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
      limit = 74; // the leading space takes one octet
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const pad = (n: number) => String(n).padStart(2, '0');
const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const icsStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T` +
  `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

/**
 * Upcoming charges (today's unlogged one included) for the next
 * EXPORT_MONTHS months, as all-day events. Each event's UID is the
 * subscription (its offline-created ID once synced, which stays the same)
 * and due day, so calendars that match UIDs update events on
 * re-import instead of duplicating them.
 */
export function buildIcs(subs: Subscription[], now: Date = new Date()): string {
  const to = new Date(now.getFullYear(), now.getMonth() + EXPORT_MONTHS, now.getDate() - 1);
  const stamp = icsStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Recurr//Subscription charges//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Recurr charges',
  ];
  for (const sub of subs)
    for (const charge of chargesBetween(sub, now, to, now)) {
      if (charge.status !== 'due' && charge.status !== 'upcoming') continue;
      const end = new Date(charge.date);
      end.setDate(end.getDate() + 1);
      const notes = [
        charge.trialEnd
          ? t('calendar.icsTrial')
          : t('calendar.icsCharge', { cycle: getBillingCycleLabel(sub.billingCycle) }),
        t('calendar.icsNote'),
      ];
      lines.push(
        'BEGIN:VEVENT',
        `UID:${escapeText(`${sub.localOriginId ?? sub.id}-${icsDate(charge.date)}`)}@recurr`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(charge.date)}`,
        `DTEND;VALUE=DATE:${icsDate(end)}`,
        `SUMMARY:${escapeText(`${sub.serviceName} · ${priceWithShare(charge.fullAmount, charge.amount, charge.currency)}`)}`,
        `DESCRIPTION:${escapeText(notes.join('\n'))}`,
        `CATEGORIES:${escapeText(categoryLabel(sub.category))}`,
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
