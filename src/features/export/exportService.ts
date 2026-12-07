import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { DateFormatId, formatDate as formatDateBase } from '@/src/constants/dateFormats';
import { Subscription } from '@/src/features/subscriptions/types';
import { normalizeSplit, shareOf } from '@/src/features/subscriptions/split';
import {
  displayTrialStart,
  displayEndDay,
  displayPriorEnd,
} from '@/src/features/subscriptions/billingCalendar';
import { appLocale, t } from '@/src/i18n';
import { categoryLabel, cycleLabel, paymentMethodLabel } from '@/src/i18n/labels';

/**
 * Formats a timestamp to a date string using the user's preferred format.
 * Includes time for timestamps that need it (createdAt, updatedAt).
 */
function formatTimestamp(
  timestamp: number | undefined,
  dateFormat: DateFormatId,
  includeTime: boolean = false
): string {
  if (timestamp === undefined) return '';
  const date = new Date(timestamp);
  const formattedDate = formatDateBase(date, dateFormat);

  if (!includeTime) {
    return formattedDate;
  }

  // Append time in user's locale format
  const time = date.toLocaleTimeString(appLocale(), {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${formattedDate} ${time}`;
}

/**
 * Escapes a value for CSV (handles commas, quotes, and newlines)
 */
function escapeCSV(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Your share of the bill to the cent, the same in the CSV and the Markdown report. */
const myShareRounded = (sub: Subscription) => Math.round(sub.amount * shareOf(sub) * 100) / 100;

/**
 * CSV column headers
 */
export const CSV_HEADERS = [
  'ID',
  'Service Name',
  'Category',
  'Amount',
  'Currency',
  'Billing Cycle',
  'Billing Day',
  'Start Date',
  'End Date',
  'Payment Method',
  'Notes',
  'Archived',
  'Reminder Days',
  'Reminder Hour (24h)',
  'Created At',
  'Updated At',
  // Appended (not inserted) so existing column positions stay stable.
  'Trial Started',
  'Trial Ends',
  'Price History',
  'Cancelled At',
  // Shared costs: head count, custom share (blank = equal) and your share of the bill.
  'Split People',
  'My Share %',
  'My Share',
];

/**
 * Generates CSV content from subscriptions
 */
export const BACKUP_HEADERS = [
  'Backup Version',
  'Status',
  'Creation Day',
  'End Date Before Cancel',
  'Previous Prices',
  'Billing Gaps',
  'Local Origin ID',
];

export function generateCSV(
  subscriptions: Subscription[],
  dateFormat: DateFormatId,
  backup = false
): string {
  if (backup) dateFormat = 'YYYY-MM-DD';
  const instant = (ts: number) =>
    backup ? new Date(ts).toISOString() : formatTimestamp(ts, dateFormat, true);
  const day = (ts: number) => formatDateBase(new Date(ts), 'YYYY-MM-DD');
  const rows: string[] = [];
  const withLogs = backup && subscriptions.some((s) => Object.keys(s.paymentLogs ?? {}).length > 0);

  // Header row
  rows.push(
    (backup
      ? [...CSV_HEADERS, ...BACKUP_HEADERS, ...(withLogs ? ['Payment Logs'] : [])]
      : CSV_HEADERS
    ).join(',')
  );

  // Data rows
  for (const sub of subscriptions) {
    const split = normalizeSplit(sub.split);
    const row = [
      escapeCSV(sub.id),
      escapeCSV(sub.serviceName),
      escapeCSV(sub.category),
      escapeCSV(sub.amount),
      escapeCSV(sub.currency),
      escapeCSV(sub.billingCycle),
      escapeCSV(sub.billingDay),
      escapeCSV(
        backup && sub.billingStartDay
          ? sub.billingStartDay
          : formatTimestamp(sub.startDate, dateFormat)
      ),
      escapeCSV(formatTimestamp(backup ? displayEndDay(sub)?.getTime() : sub.endDate, dateFormat)),
      escapeCSV(sub.paymentMethod ?? ''),
      escapeCSV(sub.notes ?? ''),
      escapeCSV(sub.isArchived || sub.status === 'Archived' ? 'Yes' : 'No'),
      escapeCSV(sub.reminderDays ?? ''),
      escapeCSV(sub.reminderHour ?? ''),
      escapeCSV(instant(sub.createdAt)),
      escapeCSV(instant(sub.updatedAt)),
      escapeCSV(
        formatTimestamp(
          backup ? displayTrialStart(sub)?.getTime() : (sub.trialStartedAt ?? undefined),
          dateFormat
        )
      ),
      escapeCSV(
        backup &&
          sub.billingStartDay &&
          sub.trialEndsAt === sub.startDate &&
          sub.trialEndsAt != null
          ? sub.billingStartDay
          : formatTimestamp(sub.trialEndsAt ?? undefined, dateFormat)
      ),
      // Previous prices, oldest first: "13.99 USD until <date>; ..."
      escapeCSV(
        (sub.priceHistory ?? [])
          .map((p) => `${p.amount} ${p.currency} until ${formatTimestamp(p.until, dateFormat)}`)
          .join('; ')
      ),
      escapeCSV(
        backup && sub.cancelledAt != null
          ? instant(sub.cancelledAt)
          : formatTimestamp(sub.cancelledAt ?? undefined, dateFormat)
      ),
      escapeCSV(split?.people ?? ''),
      escapeCSV(split?.myPercent ?? ''),
      escapeCSV(split ? myShareRounded(sub) : ''),
      ...(backup
        ? [
            withLogs ? 3 : 2,
            sub.status,
            sub.creationDay ?? day(sub.createdAt),
            sub.endDateBeforeCancel == null ? '' : day(+displayPriorEnd(sub)!),
            JSON.stringify((sub.priceHistory ?? []).map((p) => ({ ...p, until: day(p.until) }))),
            JSON.stringify(
              (sub.billingGaps ?? []).map((g) => ({
                endedOn: day(g.endedOn),
                resumedOn: day(g.resumedOn),
              }))
            ),
            sub.localOriginId ?? '',
            ...(withLogs ? [JSON.stringify(sub.paymentLogs ?? {})] : []),
          ].map(escapeCSV)
        : []),
    ];
    rows.push(row.join(','));
  }

  return rows.join('\n');
}

/**
 * Generates Markdown table content from subscriptions
 */
export function generateMarkdown(subscriptions: Subscription[]): string {
  const lines: string[] = [];

  // Title
  lines.push(`# ${t('exportReport.title')}`);
  lines.push('');
  lines.push(t('exportReport.exportedOn', { date: new Date().toLocaleDateString(appLocale()) }));
  lines.push('');

  if (subscriptions.length === 0) {
    lines.push(t('settings.noDataBody'));
    return lines.join('\n');
  }

  // Table header
  const columns = [
    t('exportReport.service'),
    t('exportReport.category'),
    t('exportReport.amount'),
    t('exportReport.billingCycle'),
    t('exportReport.billingDay'),
    t('exportReport.paymentMethod'),
    t('exportReport.trialEnds'),
    t('split.share'),
  ];
  lines.push(`| ${columns.join(' | ')} |`);
  lines.push(`|${columns.map((c) => '-'.repeat(c.length + 2)).join('|')}|`);

  // Table rows
  for (const sub of subscriptions) {
    const amount = `${sub.currency} ${sub.amount.toFixed(2)}`;
    const split = normalizeSplit(sub.split);
    // Escape pipe characters to prevent table formatting issues
    const escapeCell = (val: string | number) => String(val).replace(/\|/g, '\\|');
    const row = [
      escapeCell(sub.serviceName),
      escapeCell(categoryLabel(sub.category)),
      escapeCell(amount),
      escapeCell(cycleLabel(sub.billingCycle)),
      escapeCell(sub.billingDay),
      escapeCell(sub.paymentMethod ? paymentMethodLabel(sub.paymentMethod) : '-'),
      escapeCell(sub.trialEndsAt ? new Date(sub.trialEndsAt).toLocaleDateString(appLocale()) : '-'),
      escapeCell(
        split
          ? `${sub.currency} ${myShareRounded(sub).toFixed(2)} (${t('split.splitWays', {
              count: split.people,
            })})`
          : '-'
      ),
    ];
    lines.push(`| ${row.join(' | ')} |`);
  }

  lines.push('');
  lines.push(t('exportReport.total', { count: subscriptions.length }));

  return lines.join('\n');
}

export type ExportFormat = 'csv' | 'markdown';

const exportFolder = () => new Directory(Paths.cache, 'exports');
// Bumped on sign-out: an export still running for the previous account must
// not write its file, or open the share sheet, afterwards.
let session = 0;
/** Take this before loading the data to export; pass it to exportData. */
export const exportSession = () => session;

/**
 * Removes earlier export files. Runs before each export (an export can't be
 * deleted right after sharing: on Android the receiving app may read it after
 * the share sheet has closed).
 */
function removeExports(): void {
  try {
    const folder = exportFolder();
    if (folder.exists) folder.delete();
  } catch {
    // Nothing more to do: the system clears the cache in time.
  }
}

/** On sign-out: exports hold this account's data. Also stops any running export. */
export function clearExportCache(): void {
  session++;
  removeExports();
}

/**
 * Exports subscription data to a file and opens the share sheet
 */
export async function exportData(
  subscriptions: Subscription[],
  format: ExportFormat,
  includeArchived: boolean,
  dateFormat: DateFormatId,
  started: number = exportSession()
): Promise<void> {
  // Filter subscriptions based on archive preference
  const filteredSubs = includeArchived
    ? subscriptions
    : subscriptions.filter((sub) => !sub.isArchived);

  // Generate content based on format
  const content =
    format === 'csv' ? generateCSV(filteredSubs, dateFormat, true) : generateMarkdown(filteredSubs);

  // Determine file extension and name
  const extension = format === 'csv' ? 'csv' : 'md';
  const timestamp = new Date().toISOString().split('T')[0];
  const fileName = `subscriptions_${timestamp}.${extension}`;

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(t('common.sharingUnavailable'));
  }
  if (started !== session) return; // signed out meanwhile

  // Only the latest export is kept. It stays after sharing: the receiving app
  // may still be reading it (see clearExportCache).
  removeExports();
  const folder = exportFolder();
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, fileName);
  file.create({ overwrite: true });
  file.write(content);

  await Sharing.shareAsync(file.uri, {
    mimeType: format === 'csv' ? 'text/csv' : 'text/markdown',
    dialogTitle: t('exportReport.dialogTitle'),
  });
}
