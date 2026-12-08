import { LegendList } from '@legendapp/list';
import { Add01Icon } from '@hugeicons/core-free-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { AppIcon } from '@/src/components/ui/AppIcon';
import type { CustomServiceInput } from '@/src/constants/customServices';
import { Service, SERVICES } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { ServiceFormSheet } from '@/src/features/services/ServiceFormSheet';
import { useCustomServices } from '@/src/features/services/useCustomServices';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

// Union type for both predefined and custom services
type UnifiedService = Service & { isCustom?: boolean; color?: string; id?: string };

export type ServiceSelection = {
  name: string;
  category: SubscriptionCategory;
};

type Props = {
  visible: boolean;
  selectedService?: string;
  onSelect: (service: ServiceSelection) => void;
  onClose: () => void;
};

export const ServiceSelectorModal = mountOnFirstOpen(ServiceSelector);

function ServiceSelector({ visible, selectedService = '', onSelect, onClose }: Props) {
  const { colors } = useTheme();
  const {
    customServices,
    isLoading: isLoadingCustomServices,
    addService: addCustomService,
  } = useCustomServices();

  const [search, setSearch] = useState('');
  // A service that isn't listed is made in the shared full-screen sheet.
  const [creating, setCreating] = useState(false);

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setSearch('');
      setCreating(false);
    }
  }, [visible]);

  // Combine predefined services with custom services (custom first for better discoverability)
  const allServices = useMemo((): UnifiedService[] => {
    const customAsUnified: UnifiedService[] = customServices.map((cs) => ({
      id: cs.id,
      name: cs.name,
      category: cs.category,
      isCustom: true,
      color: cs.color,
    }));
    return [...customAsUnified, ...SERVICES];
  }, [customServices]);

  const filteredServices = useMemo(() => {
    if (!search.trim()) return allServices;
    const term = search.toLowerCase().trim();
    return allServices.filter(
      (s) =>
        s.name.toLowerCase().includes(term) ||
        s.category.toLowerCase().includes(term) ||
        categoryLabel(s.category).toLowerCase().includes(term)
    );
  }, [search, allServices]);

  const hasNoResults = filteredServices.length === 0 && search.trim().length > 0;

  const handleSelect = useCallback(
    (service: UnifiedService) => {
      onSelect({ name: service.name, category: service.category });
    },
    [onSelect]
  );

  // Made, then picked for the subscription straight away.
  const createService = useCallback(
    async (input: CustomServiceInput) => {
      const created = await addCustomService(input);
      if (created) onSelect({ name: created.name, category: created.category });
    },
    [addCustomService, onSelect]
  );

  const renderItem = useCallback(
    ({ item }: { item: UnifiedService }) => {
      const isSelected = item.name === selectedService;

      const leftElement = (
        <View>
          <ServiceLogo serviceName={item.name} domain={item.domain} size={32} />
        </View>
      );

      const rightElement = isSelected ? undefined : item.isCustom ? (
        <Text
          style={[
            styles.customBadge,
            { color: colors.tint, backgroundColor: colors.badgeBackground },
          ]}
        >
          {t('services.customBadge')}
        </Text>
      ) : null;

      return (
        <BaseModalListItem
          label={item.name}
          sublabel={categoryLabel(item.category)}
          isSelected={isSelected}
          onPress={() => handleSelect(item)}
          leftElement={leftElement}
          rightElement={rightElement}
        />
      );
    },
    [handleSelect, selectedService, colors]
  );

  const keyExtractor = useCallback((item: UnifiedService) => {
    if (item.isCustom && item.id) {
      return `${item.name}-${item.id}-custom`;
    }
    return `${item.name}-predefined`;
  }, []);

  return (
    <>
      <BaseModal
        visible={visible}
        title={t('services.select')}
        onClose={onClose}
        showSearch
        searchPlaceholder={t('services.search')}
        searchValue={search}
        onSearchChange={setSearch}
      >
        {hasNoResults ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              {t('services.noneFound')}
            </Text>
            <Pressable
              style={[styles.addButton, { backgroundColor: colors.tint }]}
              onPress={() => setCreating(true)}
              accessibilityRole="button"
              testID="serviceSelectorAdd"
            >
              <AppIcon icon={Add01Icon} color="#FFFFFF" size={18} />
              <Text style={styles.addButtonText}>
                {t('services.addNamed', { name: search.trim() })}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {isLoadingCustomServices && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={colors.tint} />
                <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
                  {t('services.loadingCustom')}
                </Text>
              </View>
            )}
            <LegendList
              data={filteredServices}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              style={styles.list}
              showsVerticalScrollIndicator={false}
              recycleItems
              extraData={customServices}
            />
          </>
        )}
      </BaseModal>
      <ServiceFormSheet
        visible={creating}
        initialName={search}
        customServices={customServices}
        onSave={createService}
        onClose={() => setCreating(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  customBadge: {
    fontSize: FONT_SIZE.xs,
    fontFamily: FONT_FAMILY.semiBold,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.compact,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: SPACING.xxxl,
    gap: SPACING.lg,
  },
  emptyText: {
    fontSize: FONT_SIZE.lg,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
  },
  addButtonText: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
    color: '#FFFFFF',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
  },
  loadingText: {
    fontSize: FONT_SIZE.md,
  },
});
