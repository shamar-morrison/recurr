import {
  AiBrain01Icon,
  AppWindowIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  LightbulbIcon,
  MoreHorizontalCircleIcon,
  MusicNote01Icon,
  PlayCircle02Icon,
  Restaurant01Icon,
  ShoppingCart01Icon,
  Tag01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react-native';
import React, { useMemo, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, View } from 'react-native';

import { getCategoryColors } from '@/constants/colors';
import { CategoryCreatorModal } from '@/src/components/CategoryCreatorModal';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { Button } from '@/src/components/ui/Button';
import { DropdownField } from '@/src/components/ui/DropdownField';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { BORDER_RADIUS } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type {
  CustomCategory,
  CustomCategoryInput,
} from '@/src/features/subscriptions/categoriesRepo';
import { isDefaultCategory, type DefaultCategory } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

const icons: Record<DefaultCategory, IconSvgElement> = {
  Streaming: PlayCircle02Icon,
  Music: MusicNote01Icon,
  Software: AppWindowIcon,
  Utilities: LightbulbIcon,
  Health: HeartPulseIcon,
  Food: Restaurant01Icon,
  Education: GraduationCapIcon,
  Shopping: ShoppingCart01Icon,
  AI: AiBrain01Icon,
  Other: MoreHorizontalCircleIcon,
};

function CategoryIcon({ name, color }: { name: string; color?: string }) {
  const { bg, text } = getCategoryColors(name, color);
  return (
    <View style={[styles.tile, { backgroundColor: bg }]}>
      <AppIcon icon={isDefaultCategory(name) ? icons[name] : Tag01Icon} color={text} size={20} />
    </View>
  );
}

type Props = {
  value: string;
  categories: string[];
  customCategories: CustomCategory[];
  isLoading: boolean;
  disabled: boolean;
  onSelect: (name: string) => void;
  onCreate: (input: CustomCategoryInput) => Promise<CustomCategory>;
};

type PickerProps = Pick<
  Props,
  'value' | 'categories' | 'customCategories' | 'onSelect' | 'isLoading'
> & {
  visible: boolean;
  onClose: () => void;
  onDismiss: () => void;
  onRequestCreate: () => void;
};

const CategoryPicker = mountOnFirstOpen(function CategoryPicker({
  visible,
  value,
  categories,
  customCategories,
  isLoading,
  onSelect,
  onClose,
  onDismiss,
  onRequestCreate,
}: PickerProps) {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const matches = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? categories.filter((name) => categoryLabel(name).toLowerCase().includes(query))
      : categories;
  }, [categories, search]);
  const customColors = useMemo(
    () => new Map(customCategories.map((c) => [c.name, c.color])),
    [customCategories]
  );

  return (
    <BaseModal
      visible={visible}
      title={t('editor.selectCategory')}
      showSearch
      searchPlaceholder={t('editor.searchCategories')}
      searchValue={search}
      onSearchChange={setSearch}
      onDismiss={onDismiss}
      onClose={() => {
        setSearch('');
        onClose();
      }}
      footer={
        <Button
          title={t('editor.createCategory')}
          disabled={isLoading}
          onPress={() => {
            setSearch('');
            onRequestCreate();
          }}
          testID="subscriptionEditorCategoryAdd"
        />
      }
    >
      <FlatList
        data={matches}
        keyExtractor={(name) => name}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={10}
        ListEmptyComponent={
          <Text style={{ color: colors.secondaryText }}>
            {isLoading ? t('editor.loadingCategories') : t('editor.noMatchingCategories')}
          </Text>
        }
        renderItem={({ item }) => (
          <BaseModalListItem
            label={categoryLabel(item)}
            isSelected={item === value}
            leftElement={<CategoryIcon name={item} color={customColors.get(item)} />}
            onPress={() => {
              setSearch('');
              onSelect(item);
            }}
            testID={`subscriptionEditorCategory_${item}`}
          />
        )}
      />
    </BaseModal>
  );
});

export function CategoryField({
  value,
  categories,
  customCategories,
  isLoading,
  disabled,
  onSelect,
  onCreate,
}: Props) {
  const [step, setStep] = useState<'closed' | 'pick' | 'dismissing' | 'create'>('closed');
  return (
    <>
      <DropdownField
        value={value ? categoryLabel(value) : value}
        accessibilityLabel={t('editor.categoryA11y', { name: categoryLabel(value) })}
        disabled={disabled}
        icon={
          <CategoryIcon
            name={value}
            color={customCategories.find((c) => c.name === value)?.color}
          />
        }
        onPress={() => setStep('pick')}
        testID="subscriptionEditorCategory"
      />
      <CategoryPicker
        visible={step === 'pick'}
        value={value}
        categories={categories}
        customCategories={customCategories}
        isLoading={isLoading}
        onSelect={(name) => {
          onSelect(name);
          setStep('closed');
        }}
        onClose={() => setStep('closed')}
        // iOS must finish dismissing one native modal before presenting the next.
        onRequestCreate={() => setStep(Platform.OS === 'ios' ? 'dismissing' : 'create')}
        onDismiss={() => setStep((current) => (current === 'dismissing' ? 'create' : current))}
      />
      <CategoryCreatorModal
        visible={step === 'create'}
        existingCategories={categories}
        onClose={() => setStep('closed')}
        onSave={async (input) => {
          onSelect((await onCreate(input)).name);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.control,
  },
});
