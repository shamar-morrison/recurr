import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { FlatList, StyleSheet } from 'react-native';

import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { CURRENCIES, Currency } from '@/src/constants/currencies';
import { t } from '@/src/i18n';

type Props = {
  visible: boolean;
  selectedCurrency?: string;
  onSelect: (currencyCode: string) => void;
  onClose: () => void;
};

export const CurrencySelectorModal = mountOnFirstOpen(CurrencySelector);

function CurrencySelector({ visible, selectedCurrency = '', onSelect, onClose }: Props) {
  const [search, setSearch] = useState('');

  // Reset search when modal opens
  useEffect(() => {
    if (visible) {
      setSearch('');
    }
  }, [visible]);

  const filteredCurrencies = useMemo(() => {
    if (!search.trim()) return CURRENCIES;
    const term = search.toLowerCase().trim();
    return CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(term) ||
        c.name.toLowerCase().includes(term) ||
        c.symbol.toLowerCase().includes(term)
    );
  }, [search]);

  const handleSelect = useCallback(
    (currency: Currency) => {
      onSelect(currency.code);
    },
    [onSelect]
  );

  const renderItem = useCallback(
    ({ item }: { item: Currency }) => {
      const isSelected = item.code === selectedCurrency;
      return (
        <BaseModalListItem
          label={item.code}
          sublabel={item.name}
          isSelected={isSelected}
          onPress={() => handleSelect(item)}
        />
      );
    },
    [handleSelect, selectedCurrency]
  );

  const keyExtractor = useCallback((item: Currency) => item.code, []);

  return (
    <BaseModal
      visible={visible}
      title={t('editor.selectCurrency')}
      onClose={onClose}
      showSearch
      searchPlaceholder={t('editor.searchCurrencies')}
      searchValue={search}
      onSearchChange={setSearch}
    >
      <FlatList
        data={filteredCurrencies}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        style={styles.list}
        showsVerticalScrollIndicator={false}
        initialNumToRender={15}
        maxToRenderPerBatch={10}
        windowSize={10}
      />
    </BaseModal>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
});
