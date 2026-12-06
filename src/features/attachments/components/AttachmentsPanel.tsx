import {
  Add01Icon,
  Camera01Icon,
  Cancel01Icon,
  Delete02Icon,
  File01Icon,
  Image01Icon,
  Pdf01Icon,
} from '@hugeicons/core-free-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { PremiumBadge } from '@/src/components/ui/PremiumBadge';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { attachmentUrl } from '../attachmentsRepo';
import { openPdf } from '../openAttachment';
import type { PickSource } from '../pickAttachment';
import type { Attachment } from '../types';
import { useAttachments, type PendingUpload } from '../useAttachments';
import { t } from '@/src/i18n';

type Props = {
  subscriptionId: string;
  /** Only this charge's receipts, and new files are attached to it. */
  chargeDate?: string;
  /** How a charge date (YYYY-MM-DD) or a time is shown. */
  formatDay: (day: Date) => string;
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const dayOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * A subscription's receipts and files, or one charge's: the list, uploads in
 * progress and adding one. Adding is for Premium; anyone keeps seeing and can
 * delete the files they have.
 */
export function AttachmentsPanel({ subscriptionId, chargeDate, formatDay }: Props) {
  const { colors } = useTheme();
  const { isPremium } = useAuth();
  const files = useAttachments(subscriptionId);
  const [choosing, setChoosing] = useState(false);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const shown = chargeDate
    ? files.attachments.filter((a) => a.chargeDate === chargeDate)
    : files.attachments;
  const pending = files.pending.filter((p) => !chargeDate || p.chargeDate === chargeDate);

  const open = async (attachment: Attachment) => {
    if (attachment.kind === 'image') return setViewing(attachment);
    if (opening) return;
    setOpening(attachment.id);
    try {
      await openPdf(attachment);
    } catch (error) {
      console.warn('[attachments] open failed', error);
      Alert.alert(t('files.couldntOpen'), t('files.checkConnection'));
    } finally {
      setOpening(null);
    }
  };

  const confirmDelete = (attachment: Attachment) =>
    Alert.alert(t('files.deleteTitle'), t('files.deleteBody', { name: attachment.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => void files.remove(attachment),
      },
    ]);

  const describe = (a: Attachment) => {
    const when =
      a.chargeDate && !chargeDate
        ? t('files.chargeOn', { date: formatDay(dayOf(a.chargeDate)) })
        : t('files.addedOn', { date: formatDay(new Date(a.createdAt)) });
    return `${when} · ${formatFileSize(a.size)}`;
  };

  const choose = (source: PickSource) => {
    setChoosing(false);
    void files.add(source, chargeDate);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]} testID="attachmentsPanel">
      {files.isLoading ? (
        <View style={styles.message}>
          <ActivityIndicator color={colors.secondaryText} />
        </View>
      ) : files.isError ? (
        <Pressable onPress={() => void files.refetch()} style={styles.message}>
          <Text style={[styles.hint, { color: colors.secondaryText }]}>
            {t('files.loadFailed')}
          </Text>
        </Pressable>
      ) : (
        shown.length === 0 &&
        pending.length === 0 && (
          <View style={styles.message}>
            <Text style={[styles.hint, { color: colors.secondaryText }]}>
              {chargeDate ? t('files.noReceiptYet') : t('files.emptyHint')}
            </Text>
          </View>
        )
      )}

      {shown.map((a, i) => (
        <View
          key={a.id}
          style={[styles.row, i === 0 && styles.first, { borderColor: colors.border }]}
        >
          <Pressable
            onPress={() => void open(a)}
            style={styles.rowMain}
            accessibilityRole="button"
            accessibilityLabel={t('files.openA11y', { name: a.name })}
            testID={`attachment_${a.id}`}
          >
            <Thumbnail attachment={a} />
            <View style={styles.rowText}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {a.name}
              </Text>
              <Text style={[styles.hint, { color: colors.secondaryText }]} numberOfLines={1}>
                {opening === a.id ? t('files.opening') : describe(a)}
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => confirmDelete(a)}
            hitSlop={8}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('files.deleteA11y', { name: a.name })}
            testID={`attachmentDelete_${a.id}`}
          >
            <AppIcon icon={Delete02Icon} size={20} color={colors.secondaryText} />
          </Pressable>
        </View>
      ))}

      {pending.map((p, i) => (
        <PendingRow key={p.key} upload={p} first={shown.length === 0 && i === 0} />
      ))}

      <Pressable
        onPress={() => (isPremium ? setChoosing(true) : router.push('/paywall'))}
        style={[styles.row, styles.add, { borderColor: colors.border }]}
        accessibilityRole="button"
        testID="attachmentAdd"
      >
        <AppIcon icon={Add01Icon} size={20} color={colors.tint} />
        <Text style={[styles.addText, { color: colors.tint }]}>
          {chargeDate ? t('files.addReceipt') : t('files.addFile')}
        </Text>
        {!isPremium && <PremiumBadge />}
      </Pressable>

      <AddFileSheet visible={choosing} onChoose={choose} onClose={() => setChoosing(false)} />
      <ImageViewer attachment={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** The download link, fetched once per file and kept while the app runs. */
function useFileUrl(attachment: Attachment | null) {
  return useQuery({
    queryKey: ['attachmentUrl', attachment?.path],
    queryFn: () => attachmentUrl(attachment!),
    enabled: attachment?.kind === 'image',
    staleTime: Infinity,
  });
}

function Thumbnail({ attachment }: { attachment: Attachment }) {
  const { colors } = useTheme();
  const url = useFileUrl(attachment).data;
  if (attachment.kind === 'image' && url)
    return (
      <Image
        source={{ uri: url }}
        style={styles.thumb}
        contentFit="cover"
        recyclingKey={attachment.id}
        accessibilityIgnoresInvertColors
      />
    );
  return (
    <View style={[styles.thumb, styles.thumbIcon, { backgroundColor: colors.tertiaryBackground }]}>
      <AppIcon
        icon={attachment.kind === 'pdf' ? Pdf01Icon : Image01Icon}
        size={20}
        color={colors.secondaryText}
      />
    </View>
  );
}

function PendingRow({ upload, first }: { upload: PendingUpload; first: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.row, first && styles.first, { borderColor: colors.border }]}
      testID="attachmentPending"
    >
      <View
        style={[styles.thumb, styles.thumbIcon, { backgroundColor: colors.tertiaryBackground }]}
      >
        <ActivityIndicator color={colors.secondaryText} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {upload.name}
        </Text>
        <Text style={[styles.hint, { color: colors.secondaryText }]}>
          {t('files.uploading', { percent: Math.round(upload.progress * 100) })}
        </Text>
      </View>
      <Pressable
        onPress={upload.cancel}
        hitSlop={8}
        accessibilityRole="button"
        testID="attachmentCancelUpload"
      >
        <Text style={[styles.cancel, { color: colors.tint }]}>{t('common.cancel')}</Text>
      </Pressable>
    </View>
  );
}

function AddFileSheet({
  visible,
  onChoose,
  onClose,
}: {
  visible: boolean;
  onChoose: (source: PickSource) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const options: { source: PickSource; label: string; icon: typeof Camera01Icon }[] = [
    { source: 'camera', label: t('files.takePhoto'), icon: Camera01Icon },
    { source: 'photo', label: t('files.choosePhoto'), icon: Image01Icon },
    { source: 'pdf', label: t('files.choosePdf'), icon: File01Icon },
  ];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} testID="attachmentSheetBackdrop">
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.card }]}>
          {options.map((o) => (
            <Pressable
              key={o.source}
              onPress={() => onChoose(o.source)}
              style={styles.sheetRow}
              accessibilityRole="button"
              testID={`attachmentSource_${o.source}`}
            >
              <AppIcon icon={o.icon} size={22} color={colors.text} />
              <Text style={[styles.name, { color: colors.text }]}>{o.label}</Text>
            </Pressable>
          ))}
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

function ImageViewer({
  attachment,
  onClose,
}: {
  attachment: Attachment | null;
  onClose: () => void;
}) {
  const { data: url, isError, refetch } = useFileUrl(attachment);
  return (
    <Modal visible={attachment !== null} animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={styles.viewer} edges={['top', 'bottom']}>
        <View style={styles.viewerHeader}>
          <Text style={styles.viewerTitle} numberOfLines={1}>
            {attachment?.name}
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            testID="attachmentViewerClose"
          >
            <AppIcon icon={Cancel01Icon} size={24} color="#fff" />
          </Pressable>
        </View>
        {url ? (
          <Image
            source={{ uri: url }}
            style={styles.viewerImage}
            contentFit="contain"
            accessibilityLabel={attachment?.name}
          />
        ) : isError ? (
          <Pressable
            onPress={() => void refetch()}
            style={[styles.viewerImage, styles.viewerMessage]}
            testID="attachmentViewerRetry"
          >
            <Text style={styles.viewerText}>{t('files.photoFailed')}</Text>
          </Pressable>
        ) : (
          <ActivityIndicator color="#fff" style={styles.viewerImage} />
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: BORDER_RADIUS.surface, overflow: 'hidden' },
  message: { padding: SPACING.lg, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  first: { borderTopWidth: 0 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  thumb: { width: 44, height: 44, borderRadius: BORDER_RADIUS.compact },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.medium },
  hint: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, lineHeight: 18 },
  iconButton: { padding: SPACING.xs },
  cancel: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  add: { minHeight: 52 },
  addText: { flex: 1, fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.semiBold },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: BORDER_RADIUS.surface,
    borderTopRightRadius: BORDER_RADIUS.surface,
    paddingVertical: SPACING.sm,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
  },
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
  },
  viewerTitle: { flex: 1, color: '#fff', fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.semiBold },
  viewerImage: { flex: 1 },
  viewerMessage: { alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  viewerText: { color: '#fff', fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.medium },
});
