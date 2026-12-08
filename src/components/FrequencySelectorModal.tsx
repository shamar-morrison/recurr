import React, { useCallback } from 'react';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { ScrollView, StyleSheet } from 'react-native';

import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { SPACING } from '@/src/constants/theme';
import { BILLING_CYCLES, BillingCycle } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { cycleLabel } from '@/src/i18n/labels';

type Props = {
  visible: boolean;
  selectedFrequency?: BillingCycle;
  onSelect: (frequency: BillingCycle) => void;
  onClose: () => void;
  /** The cycles offered; all of them by default. */
  options?: readonly BillingCycle[];
};

export const FrequencySelectorModal = mountOnFirstOpen(FrequencySelector);

function FrequencySelector({
  visible,
  selectedFrequency = 'Monthly',
  onSelect,
  onClose,
  options = BILLING_CYCLES,
}: Props) {
  const handleSelect = useCallback(
    (frequency: BillingCycle) => {
      onSelect(frequency);
    },
    [onSelect]
  );

  return (
    <BaseModal visible={visible} title={t('editor.selectFrequency')} onClose={onClose}>
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {options.map((cycle) => {
          const isSelected = cycle === selectedFrequency;
          return (
            <BaseModalListItem
              key={cycle}
              label={cycleLabel(cycle)}
              isSelected={isSelected}
              onPress={() => handleSelect(cycle)}
            />
          );
        })}
      </ScrollView>
    </BaseModal>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    paddingBottom: SPACING.xl,
  },
});
