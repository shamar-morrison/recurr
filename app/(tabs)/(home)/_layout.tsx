import { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { Stack } from 'expo-router';
import React from 'react';

import { StackHeader } from '@/src/components/ui/StackHeader';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

function HomeHeader({ options }: NativeStackHeaderProps) {
  return (
    <StackHeader
      title={t('home.headerTitle')}
      subtitle={t('home.headerSubtitle')}
      headerRight={options.headerRight?.({ canGoBack: false })}
    />
  );
}

/**
 * Factory to create a simple header component with a configurable default title.
 */
function createSimpleHeader(defaultTitle: () => string) {
  return function SimpleHeader({ options, navigation }: NativeStackHeaderProps) {
    const title = typeof options.title === 'string' ? options.title : defaultTitle();
    const canGoBack = navigation.canGoBack();
    const headerLeft = options.headerLeft?.({ canGoBack });
    const headerRight = options.headerRight?.({ canGoBack });

    return <StackHeader title={title} headerLeft={headerLeft} headerRight={headerRight} />;
  };
}

const EditorHeader = createSimpleHeader(() => t('home.subscription'));
const DetailsHeader = createSimpleHeader(() => t('details.title'));
const HistoryHeader = createSimpleHeader(() => t('history.title'));
const SpendingHistoryHeader = createSimpleHeader(() => t('spendingHistory.title'));
const CalendarHeader = createSimpleHeader(() => t('calendar.title'));

export default function HomeStackLayout() {
  const { colors } = useTheme();

  return (
    <Stack
      initialRouteName="subscriptions"
      screenOptions={{
        headerShadowVisible: false,
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Screen
        name="subscriptions"
        options={{
          header: (props) => <HomeHeader {...props} />,
        }}
      />
      <Stack.Screen
        name="subscription-details"
        options={{
          header: (props) => <DetailsHeader {...props} />,
        }}
      />
      <Stack.Screen
        name="subscription-editor"
        listeners={
          __DEV__
            ? {
                transitionStart: ({ data }) => {
                  if (!data.closing)
                    console.log('[editor timing] slide start', Math.round(performance.now()));
                },
                transitionEnd: ({ data }) => {
                  if (!data.closing)
                    console.log('[editor timing] slide end', Math.round(performance.now()));
                },
              }
            : undefined
        }
        options={{
          header: (props) => <EditorHeader {...props} />,
        }}
      />
      <Stack.Screen
        name="payment-history"
        options={{
          header: (props) => <HistoryHeader {...props} />,
        }}
      />
      <Stack.Screen
        name="spending-history"
        options={{
          header: (props) => <SpendingHistoryHeader {...props} />,
        }}
      />
      <Stack.Screen
        name="calendar"
        options={{
          header: (props) => <CalendarHeader {...props} />,
        }}
      />
    </Stack>
  );
}
