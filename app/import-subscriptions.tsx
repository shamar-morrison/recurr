import { useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { Stack } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { Button } from '@/src/components/ui/Button';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { useRemoteConfig } from '@/src/features/config/useRemoteConfig';
import { MAX_FILE_BYTES } from '@/src/features/restore/csv';
import { parseBackup, type DateOrder } from '@/src/features/restore/parseBackup';
import { previewBackup, remainingSlots } from '@/src/features/restore/preview';
import {
  readDestination,
  insertRestored,
  restoreReminder,
} from '@/src/features/restore/firestoreRestore';
import {
  restoreSelection,
  type Destination,
  type RestoreResult,
} from '@/src/features/restore/restore';
import { DEFAULT_CATEGORIES } from '@/src/features/subscriptions/types';

export default function ImportSubscriptionsScreen() {
  const { user } = useAuth();
  return (
    <>
      <Stack.Screen options={{ title: 'Import subscriptions' }} />
      {user ? (
        <ImportForm key={user.uid} uid={user.uid} />
      ) : (
        <Text>Sign in to restore subscriptions.</Text>
      )}
    </>
  );
}

function ImportForm({ uid }: { uid: string }) {
  const { colors } = useTheme(),
    { isPremium, settings } = useAuth(),
    config = useRemoteConfig(),
    qc = useQueryClient();
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [order, setOrder] = useState<DateOrder>();
  const [dest, setDest] = useState<Destination | null>(null);
  const [busy, setBusy] = useState(''),
    [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [mappings, setMappings] = useState(new Map<string, string>()),
    [mapping, setMapping] = useState<string | null>(null);
  const [legacyReminders, setLegacyReminders] = useState(false);
  const [result, setResult] = useState<RestoreResult | null>(null);
  const limit = isPremium ? Infinity : config.freeTierLimit;
  const latest = useRef({ limit, enabled: true });
  latest.current = { limit, enabled: settings.remindDaysBeforeBilling > 0 };
  const mounted = useRef(true),
    locked = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const parsed = useMemo(() => {
    if (!file) return null;
    try {
      const data = parseBackup(file.text, order);
      if (data.legacy && !legacyReminders) for (const row of data.rows) row.sub.reminderDays = null;
      return data;
    } catch (e) {
      return e instanceof Error ? e : new Error('Invalid CSV');
    }
  }, [file, order, legacyReminders]);
  const data = parsed instanceof Error ? null : parsed;
  const rows = useMemo(
    () =>
      data ? previewBackup(data, dest?.subscriptions ?? [], dest?.categories ?? [], mappings) : [],
    [data, dest, mappings]
  );
  const chosen = rows.filter(
    (r) => selected.has(r.row) && (r.verdict === 'new' || r.verdict === 'possible duplicate')
  );
  const slots = remainingSlots(dest?.subscriptions ?? [], limit);
  const exceeds = chosen.filter((r) => r.sub.status !== 'Archived').length > slots;
  const names = useMemo(() => [...DEFAULT_CATEGORIES, ...(dest?.categories ?? [])], [dest]);
  const displayRows = useMemo(
    () =>
      [
        ...rows.map((candidate) => ({ n: candidate.row, candidate, issue: '' })),
        ...(data?.errors ?? []).map((e) => ({ n: e.row, candidate: null, issue: e.message })),
      ].sort((a, b) => a.n - b.n),
    [rows, data]
  );

  async function run(label: string, fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(label);
    setError('');
    try {
      await fn();
    } catch (e) {
      if (mounted.current && !/cancel(?:led|ed)|dismissed/i.test(String(e)))
        setError(e instanceof Error ? e.message : 'Unable to complete this step.');
    } finally {
      locked.current = false;
      if (mounted.current) setBusy('');
    }
  }
  async function verify() {
    setDest(null);
    setSelected(new Set());
    try {
      const d = await readDestination(uid);
      if (mounted.current) setDest(d);
    } catch {
      if (mounted.current)
        setError(
          'File preview is available. Connect to the internet and verify your account before restoring.'
        );
    }
  }
  function pick() {
    void run('Reading file…', async () => {
      const picked = await File.pickFileAsync();
      const f = Array.isArray(picked) ? picked[0] : picked;
      if (!f || !mounted.current) return;
      if (!f.size || f.size > MAX_FILE_BYTES)
        throw new Error('Choose a readable CSV file between 1 byte and 2 MB.');
      const text = await f.text();
      if (!mounted.current) return;
      setFile({ name: new File(f.uri).name, text });
      setOrder(undefined);
      setLegacyReminders(false);
      setResult(null);
      setMappings(new Map());
      await verify();
    });
  }
  async function invalidate() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['subscriptions', uid] }),
      qc.invalidateQueries({ queryKey: ['categories', uid] }),
      qc.invalidateQueries({ queryKey: ['subscription', uid] }),
    ]);
  }
  function confirm() {
    if (!data || !dest || !chosen.length || exceeds || config.loading) return;
    void run('Restoring…', async () => {
      const r = await restoreSelection(
        {
          account: () => (mounted.current ? uid : undefined),
          limit: () => latest.current.limit,
          read: readDestination,
          insert: insertRestored,
          reminder: async (u, s) => {
            if (latest.current.enabled) await restoreReminder(u, s);
          },
        },
        uid,
        data,
        chosen,
        mappings,
        (n) => {
          if (mounted.current) setBusy(`${n} processed…`);
        }
      );
      if (mounted.current) {
        setResult(r);
        setSelected(new Set());
        setDest(null);
      }
      await invalidate();
    });
  }
  const label = (s: string) => <Text style={{ color: colors.text }}>{s}</Text>;
  const button = (title: string, onPress: () => void, disabled = false) => (
    <Button
      title={title}
      onPress={onPress}
      size="sm"
      variant="outline"
      disabled={!!busy || disabled}
    />
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <FlatList
        data={result ? [] : displayRows}
        keyExtractor={(r) => String(r.n)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.stack}>
            {label(
              'Restore subscriptions from a Recurr CSV backup or a spreadsheet. Review the file first. Existing records are kept.'
            )}
            {button(file ? 'Choose another CSV' : 'Choose CSV file', pick)}
            {!file &&
              label(
                'Spreadsheet headers: Service Name, Amount, Currency, Billing Cycle, Billing Day, Start Date. Use YYYY-MM-DD for dates.'
              )}
            {!!file && label(file.name)}
            {!!busy && label(busy)}
            {!!error && label(error)}
            {parsed instanceof Error && label(parsed.message)}
            {result ? (
              <>
                {label(
                  `Restored and synced: ${result.added}. Already present at confirmation: ${result.skipped}.`
                )}
                {result.stopped && label(`${result.stopped} Review the same file to resume.`)}
                {result.reminderFailures.length > 0 && (
                  <>
                    {label(
                      `Restored, but reminders not scheduled: ${result.reminderFailures.map((s) => s.serviceName).join(', ')}. Check notification permissions.`
                    )}
                    {button(
                      'Retry reminders only',
                      () =>
                        void run('Checking reminders…', async () => {
                          const failed: RestoreResult['reminderFailures'] = [];
                          for (const s of result.reminderFailures) {
                            if (!mounted.current) return;
                            try {
                              if (!latest.current.enabled) throw Error();
                              await restoreReminder(uid, s);
                            } catch {
                              failed.push(s);
                            }
                          }
                          if (mounted.current) setResult({ ...result, reminderFailures: failed });
                          await invalidate();
                        })
                    )}
                  </>
                )}
                {button(
                  'Review file again',
                  () =>
                    void run('Checking account…', async () => {
                      setResult(null);
                      await verify();
                    })
                )}
              </>
            ) : (
              data && (
                <>
                  {data.legacy && (
                    <>
                      {label(
                        'Older Recurr export: unarchived rows are assumed active. Pauses, prior terms and unpaid intervals cannot be recovered. Times may have only day precision.'
                      )}
                      {button(
                        `Legacy reminders: ${legacyReminders ? 'restore preferences' : 'off'} (change)`,
                        () => {
                          setLegacyReminders(!legacyReminders);
                          setSelected(new Set());
                        }
                      )}
                    </>
                  )}
                  {(data.needsDateOrder || order) && (
                    <>
                      {label(
                        `Date order: ${order ?? 'choose one'}. 03/04/2026 is 3 April in DMY or March 4 in MDY.`
                      )}
                      {button('Day / Month / Year', () => {
                        setOrder('DMY');
                        setSelected(new Set());
                      })}
                      {button('Month / Day / Year', () => {
                        setOrder('MDY');
                        setSelected(new Set());
                      })}
                    </>
                  )}
                  {!dest ? (
                    button(
                      'Verify destination account',
                      () => void run('Checking account…', verify)
                    )
                  ) : (
                    <>
                      {label(
                        `${rows.filter((r) => r.verdict === 'new').length} new · ${rows.filter((r) => r.verdict === 'possible duplicate').length} possible duplicates · ${rows.filter((r) => r.verdict === 'identical').length} identical · ${rows.filter((r) => r.verdict === 'conflict').length} conflicts · ${data.errors.length} invalid`
                      )}
                      {label(
                        `${chosen.length} selected${Number.isFinite(slots) ? ` · ${slots} non-archived slots available` : ''}. ${exceeds ? 'Deselect rows to fit your limit.' : ''}`
                      )}
                      {button('Select new rows', () =>
                        setSelected(
                          new Set(rows.filter((r) => r.verdict === 'new').map((r) => r.row))
                        )
                      )}
                      {button('Clear selection', () => setSelected(new Set()), !chosen.length)}
                      <Button
                        title={`Restore ${chosen.length} selected`}
                        onPress={confirm}
                        disabled={
                          !!busy ||
                          !chosen.length ||
                          exceeds ||
                          data.needsDateOrder ||
                          config.loading
                        }
                      />
                    </>
                  )}
                </>
              )
            )}
          </View>
        }
        renderItem={({ item }) => {
          const r = item.candidate;
          if (!r) return label(`Row ${item.n}: ${item.issue}`);
          const enabled =
            !!dest && (r.verdict === 'new' || r.verdict === 'possible duplicate') && !busy;
          return (
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected.has(r.row), disabled: !enabled }}
                disabled={!enabled}
                onPress={() =>
                  setSelected((old) => {
                    const next = new Set(old);
                    if (next.has(r.row)) next.delete(r.row);
                    else next.add(r.row);
                    return next;
                  })
                }
              >
                <Text style={[styles.title, { color: colors.text }]}>
                  {selected.has(r.row) ? '☑' : '☐'} {r.sub.serviceName}
                </Text>
                {label(
                  `Row ${r.row} · ${r.sub.amount} ${r.sub.currency} · ${r.sub.billingCycle} · ${r.sub.status}`
                )}
                {label(
                  `${dest ? `${r.verdict}: ${r.detail}` : 'Destination unverified.'} Category: ${r.sub.category}${r.createCategory && dest ? ' (will create)' : ''}`
                )}
              </Pressable>
              {enabled &&
                (r.createCategory ||
                  mappings.has(data!.rows.find((x) => x.row === r.row)!.sub.category)) &&
                button('Map category', () =>
                  setMapping(data!.rows.find((x) => x.row === r.row)!.sub.category)
                )}
            </View>
          );
        }}
      />
      {mapping && (
        <BaseModal visible title={`Map ${mapping}`} onClose={() => setMapping(null)}>
          <FlatList
            data={[mapping, ...names.filter((n) => n !== mapping)]}
            keyExtractor={(n) => n}
            renderItem={({ item }) => (
              <BaseModalListItem
                label={item === mapping ? `Create ${item}` : item}
                onPress={() => {
                  const m = new Map(mappings);
                  if (item === mapping) m.delete(mapping);
                  else m.set(mapping, item);
                  setMappings(m);
                  setSelected(new Set());
                  setMapping(null);
                }}
              />
            )}
          />
        </BaseModal>
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  content: { padding: SPACING.lg, gap: SPACING.md },
  stack: { gap: SPACING.md },
  card: { padding: SPACING.lg, borderRadius: BORDER_RADIUS.surface, gap: SPACING.sm },
  title: { fontFamily: FONT_FAMILY.bold, fontSize: FONT_SIZE.lg },
});
