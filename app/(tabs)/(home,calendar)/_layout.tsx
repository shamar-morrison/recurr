import { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { Stack } from 'expo-router';
import React from 'react';

import { StackHeader } from '@/src/components/ui/StackHeader';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

/** A tab's first screen: a title and subtitle, and no back button. */
function createTabHeader(title: () => string, subtitle: () => string) {
  return function TabHeader({ options }: NativeStackHeaderProps) {
    return (
      <StackHeader
        title={title()}
        subtitle={subtitle()}
        headerRight={options.headerRight?.({ canGoBack: false })}
      />
    );
  };
}

const HomeHeader = createTabHeader(
  () => t('home.headerTitle'),
  () => t('home.headerSubtitle')
);
const CalendarHeader = createTabHeader(
  () => t('calendar.headerTitle'),
  () => t('calendar.headerSubtitle')
);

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

/**
 * The Subscriptions and Calendar tabs share this stack and the screens in this
 * folder, so a subscription opened from the Calendar stays in the Calendar
 * tab. Each tab starts on its own screen: (home)/subscriptions and
 * (calendar)/calendar. Inside the stack, push paths without a group
 * ('/subscription-details'): Expo Router keeps the current tab.
 */
export const unstable_settings = {
  anchor: 'subscriptions',
  calendar: { anchor: 'calendar' },
};

export default function TabStackLayout({ segment }: { segment: string }) {
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      {segment === '(calendar)' ? (
        <Stack.Screen
          name="calendar"
          options={{
            header: (props) => <CalendarHeader {...props} />,
          }}
        />
      ) : (
        <Stack.Screen
          name="subscriptions"
          options={{
            header: (props) => <HomeHeader {...props} />,
          }}
        />
      )}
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
    </Stack>
  );
}
