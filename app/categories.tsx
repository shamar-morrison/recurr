import { Stack } from 'expo-router';
import { Add01Icon, Delete02Icon, PencilEdit01Icon, Tag01Icon } from '@hugeicons/core-free-icons';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getCategoryColors } from '@/constants/colors';
import { CategoryCreatorModal } from '@/src/components/CategoryCreatorModal';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { StackHeader } from '@/src/components/ui/StackHeader';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { CustomCategory, CustomCategoryInput } from '@/src/features/subscriptions/categoriesRepo';
import { useCategories } from '@/src/features/subscriptions/hooks';
import { DEFAULT_CATEGORIES } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const {
    customCategories,
    allCategories,
    isLoading,
    addCategory,
    updateCategory,
    deleteCategory,
    getSubscriptionCount,
  } = useCategories();

  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CustomCategory | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleOpenCreate = useCallback(() => {
    setEditingCategory(null);
    setShowModal(true);
  }, []);

  const handleOpenEdit = useCallback((category: CustomCategory) => {
    setEditingCategory(category);
    setShowModal(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setShowModal(false);
    setEditingCategory(null);
  }, []);

  const handleSaveCategory = useCallback(
    async (input: CustomCategoryInput) => {
      if (editingCategory) {
        // Edit mode
        await updateCategory({
          categoryId: editingCategory.id,
          oldName: editingCategory.name,
          input,
        });
      } else {
        // Create mode
        await addCategory(input);
      }
    },
    [editingCategory, addCategory, updateCategory]
  );

  const handleDeleteCategory = useCallback(
    async (category: CustomCategory) => {
      // Get subscription count
      const count = await getSubscriptionCount(category.name);

      const message =
        count > 0
          ? t('categories.deleteMove', {
              name: category.name,
              count,
              other: categoryLabel('Other'),
            })
          : t('categories.deleteBody', { name: category.name });

      Alert.alert(t('categories.deleteTitle'), message, [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            setDeletingId(category.id);
            try {
              await deleteCategory({ categoryId: category.id, categoryName: category.name });
            } catch (e) {
              const msg = e instanceof Error ? e.message : t('common.unknownError');
              Alert.alert(t('common.error'), msg);
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]);
    },
    [deleteCategory, getSubscriptionCount]
  );

  const headerRight = useMemo(
    () => (
      <Pressable
        onPress={handleOpenCreate}
        style={[styles.headerButton, { backgroundColor: colors.primary }]}
        testID="categoriesAddButton"
      >
        <AppIcon icon={Add01Icon} color="#fff" size={20} />
      </Pressable>
    ),
    [colors, handleOpenCreate]
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          header: () => (
            <StackHeader
              title={t('settings.manageCategories')}
              showBack
              headerRight={headerRight}
            />
          ),
        }}
      />

      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['bottom']}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {/* Default Categories */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
              {t('categories.defaultSection')}
            </Text>
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              {DEFAULT_CATEGORIES.map((cat, index) => {
                const categoryColors = getCategoryColors(cat);
                return (
                  <View key={cat}>
                    {index > 0 && (
                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    )}
                    <View style={styles.row}>
                      <View style={[styles.colorDot, { backgroundColor: categoryColors.text }]} />
                      <Text style={[styles.categoryName, { color: colors.text }]}>
                        {categoryLabel(cat)}
                      </Text>
                      <Text style={[styles.defaultLabel, { color: colors.secondaryText }]}>
                        {t('categories.default')}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Custom Categories */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
              {t('categories.customSection')}
            </Text>
            {isLoading ? (
              <View style={[styles.card, styles.loadingCard, { backgroundColor: colors.card }]}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : customCategories.length === 0 ? (
              <EmptyState
                icon={<AppIcon icon={Tag01Icon} color={colors.secondaryText} size={40} />}
                title={t('categories.emptyTitle')}
                description={t('categories.emptyHint')}
                size="md"
                action={
                  <Button
                    size="sm"
                    title={t('common.createOne')}
                    onPress={handleOpenCreate}
                    icon={<AppIcon icon={Add01Icon} color="#fff" size={18} />}
                  />
                }
              />
            ) : (
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {customCategories.map((cat, index) => {
                  const categoryColors = getCategoryColors(cat.name, cat.color);
                  const isDeleting = deletingId === cat.id;

                  return (
                    <View key={cat.id}>
                      {index > 0 && (
                        <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      )}
                      <View style={styles.row}>
                        <View style={[styles.colorDot, { backgroundColor: categoryColors.text }]} />
                        <Text style={[styles.categoryName, { color: colors.text }]}>
                          {cat.name}
                        </Text>

                        <View style={styles.actionButtons}>
                          <Pressable
                            onPress={() => handleOpenEdit(cat)}
                            disabled={isDeleting}
                            style={[styles.actionButton, isDeleting && { opacity: 0.5 }]}
                            testID={`categoryEdit_${cat.id}`}
                          >
                            <AppIcon icon={PencilEdit01Icon} color={colors.primary} size={20} />
                          </Pressable>

                          <Pressable
                            onPress={() => handleDeleteCategory(cat)}
                            disabled={isDeleting}
                            style={[styles.actionButton, isDeleting && { opacity: 0.5 }]}
                            testID={`categoryDelete_${cat.id}`}
                          >
                            {isDeleting ? (
                              <ActivityIndicator color={colors.negative} size="small" />
                            ) : (
                              <AppIcon icon={Delete02Icon} color={colors.negative} size={20} />
                            )}
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      <CategoryCreatorModal
        visible={showModal}
        onClose={handleCloseModal}
        onSave={handleSaveCategory}
        existingCategories={allCategories}
        editingCategory={editingCategory}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: SPACING.xl,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.xxl,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    letterSpacing: 0.5,
    marginLeft: SPACING.xs,
  },
  card: {
    borderRadius: BORDER_RADIUS.surface,
    overflow: 'hidden',
  },
  loadingCard: {
    padding: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: BORDER_RADIUS.round,
  },
  categoryName: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.medium,
  },
  defaultLabel: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44,
  },
});
