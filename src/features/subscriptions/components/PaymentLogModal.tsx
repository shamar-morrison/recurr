import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { Button } from '@/src/components/ui/Button';
import { DateInputField } from '@/src/components/ui/DateInputField';
import { BORDER_RADIUS, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { AttachmentsPanel } from '@/src/features/attachments/components/AttachmentsPanel';
import { formatMoney } from '@/src/utils/formatMoney';
import { calendarDay, paymentDay, readDecision, type PaymentEdit } from '../paymentDecisions';
import type { PaymentDecision } from '../types';
import type { PaymentHistoryEntry } from '../subscriptionsUtils';

export function PaymentLogModal({
  item,
  expected,
  onSave,
  onClose,
  formatDate,
  subscriptionId,
}: {
  item: PaymentHistoryEntry;
  /** Given, the charge's receipts are shown and can be added. */
  subscriptionId?: string;
  expected: PaymentDecision | null;
  onSave: (edit: PaymentEdit) => Promise<void>;
  onClose: () => void;
  formatDate: (date: Date) => string;
}) {
  const { colors } = useTheme();
  const paid = expected?.status === 'paid' ? expected : null;
  const [amount, setAmount] = useState(String(paid?.amount ?? item.amount)),
    [currency, setCurrency] = useState(paid?.currency ?? item.currency);
  const [date, setDate] = useState(paid ? calendarDay(paid.paidOn) : item.date);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    lock = useRef(false);
  async function submit(kind: 'paid' | 'skipped' | 'undo') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (kind === 'paid' && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(amount.trim()))
        throw new Error('Enter an amount of zero or more.');
      if (kind === 'paid' && paymentDay(date) > paymentDay(new Date()))
        throw new Error('Choose today or an earlier paid date.');
      const next =
        kind === 'undo'
          ? null
          : readDecision(
              kind === 'skipped'
                ? { status: kind, recordedAt: Date.now() }
                : {
                    status: kind,
                    amount: Number(amount),
                    currency: currency.trim().toUpperCase(),
                    paidOn: paymentDay(date),
                    recordedAt: Date.now(),
                  }
            );
      await onSave({ due: paymentDay(item.date), expected, next });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Payment could not be saved.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const input = [
    styles.input,
    { color: colors.text, borderColor: colors.border, backgroundColor: colors.card },
  ];
  return (
    <BaseModal
      visible
      title="Log payment"
      onClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text style={{ color: colors.secondaryText }}>
          Scheduled {formatDate(item.date)} · {formatMoney(item.amount, item.currency)}
        </Text>
        <Text style={{ color: colors.text }}>Amount paid</Text>
        <TextInput
          style={input}
          accessibilityLabel="Amount paid"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          editable={!busy}
        />
        <Text style={{ color: colors.text }}>Currency code</Text>
        <TextInput
          style={input}
          accessibilityLabel="Currency code"
          autoCapitalize="characters"
          maxLength={3}
          value={currency}
          onChangeText={setCurrency}
          editable={!busy}
        />
        <Text style={{ color: colors.text }}>Paid on</Text>
        <DateInputField value={date} onChange={setDate} formatDate={formatDate} disabled={busy} />
        {subscriptionId && (
          <>
            <Text style={{ color: colors.text }}>Receipts</Text>
            <AttachmentsPanel
              subscriptionId={subscriptionId}
              chargeDate={paymentDay(item.date)}
              formatDay={formatDate}
            />
          </>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: colors.negative }}>
            {error}
          </Text>
        )}
        <Button title="Confirm paid" onPress={() => submit('paid')} disabled={busy} />
        <Button
          title="Skip this payment"
          variant="secondary"
          onPress={() => submit('skipped')}
          disabled={busy}
        />
        {expected && (
          <Button
            title="Undo log"
            variant="outline"
            onPress={() => submit('undo')}
            disabled={busy}
          />
        )}
      </ScrollView>
    </BaseModal>
  );
}
const styles = StyleSheet.create({
  content: { paddingVertical: SPACING.lg, gap: SPACING.md },
  input: {
    padding: SPACING.md,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.control,
  },
});
