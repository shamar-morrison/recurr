import { render, screen } from '@testing-library/react-native';
import * as Localization from 'expo-localization';
import React from 'react';

import { StillUsingCard } from '@/src/features/stillUsing/StillUsingCard';
import type { ScheduledCharge } from '@/src/features/subscriptions/subscriptionsUtils';
import { formatTrialCountdown } from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { formatMoney } from '@/src/utils/formatMoney';
import { appLocale, syncLocale } from '../index';
import { categoryLabel, reminderLabel } from '../labels';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

// A phone set to Mexican Spanish.
beforeEach(async () => {
  (Localization.getLocales as jest.Mock).mockReturnValueOnce([
    { languageTag: 'es-MX', languageCode: 'es' },
  ]);
  await syncLocale();
});
afterEach(async () => {
  await syncLocale(); // back to the English default
});

it('formats money and dates for the phone’s locale', () => {
  expect(appLocale()).toBe('es-MX');
  expect(formatMoney(1234.5, 'MXN')).toBe(
    new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(1234.5)
  );
});

it('shows translated text, plurals and stored values', () => {
  expect(formatTrialCountdown(1)).toBe('La prueba termina mañana');
  expect(formatTrialCountdown(5)).toBe('La prueba termina en 5 días');
  expect(reminderLabel(14)).toBe('2 semanas antes');
  expect(categoryLabel('Food')).toBe('Comida');
});

it('renders a card in Spanish', async () => {
  const charge = {
    date: new Date(localDate(2026, 6, 20)),
    day: '2026-06-20',
    trialEnd: false,
    status: 'upcoming',
    amount: 15.49,
    currency: 'USD',
  } as ScheduledCharge;
  const sub = makeSubscription({ id: 'n', serviceName: 'Netflix', billingCycle: 'Yearly' });
  await render(
    <StillUsingCard
      checks={[{ sub, reason: 'renewal', charge }]}
      onKeep={jest.fn()}
      onNotAnymore={jest.fn()}
      onLater={jest.fn()}
    />
  );
  expect(screen.getByText('¿Sigues usando Netflix?')).toBeTruthy();
  expect(screen.getByText(/^Renovación anual el /)).toBeTruthy();
  expect(screen.getByText('Sí, la mantengo')).toBeTruthy();
});
