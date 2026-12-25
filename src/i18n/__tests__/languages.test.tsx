import { render, screen } from '@testing-library/react-native';
import * as Localization from 'expo-localization';
import React from 'react';

import { monthLabel } from '@/src/features/spendingHistory/parts';
import { StillUsingCard } from '@/src/features/stillUsing/StillUsingCard';
import type { ScheduledCharge } from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { formatMoney } from '@/src/utils/formatMoney';
import { formatShortDate } from '@/src/utils/formatShortDate';
import { appLanguage, appLocale, syncLocale, t } from '../index';
import { categoryLabel, cycleLabel, reminderLabel } from '../labels';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const CASES = [
  {
    tag: 'pt-BR',
    language: 'pt',
    money: 'R$ 1.234,50',
    currency: 'BRL',
    chartMonth: 'set',
    dates: ['12 de fev. de 2026', '3 de mai. de 2026'],
    charges: ['0 cobrança', '1 cobrança', '2 cobranças'],
    trial: ['O teste termina em 1 dia', 'O teste termina em 5 dias'],
    labels: ['Alimentação', 'Mensal', '2 semanas antes'],
    card: ['Ainda usa Netflix?', /^Renovação anual em /, 'Sim, vou manter'],
  },
  {
    tag: 'fr-FR',
    language: 'fr',
    money: '1 234,50 €',
    currency: 'EUR',
    chartMonth: 'sept',
    dates: ['12 févr. 2026', '3 mai 2026'],
    charges: ['0 prélèvement', '1 prélèvement', '2 prélèvements'],
    trial: ['L’essai se termine dans 1 jour', 'L’essai se termine dans 5 jours'],
    labels: ['Alimentation', 'Mensuel', '2 semaines avant'],
    card: [
      'Vous utilisez toujours Netflix\u00A0?',
      /^Renouvellement annuel le /,
      'Oui, je le garde',
    ],
  },
  {
    tag: 'de-DE',
    language: 'de',
    money: '1.234,50 €',
    currency: 'EUR',
    chartMonth: 'Sep',
    dates: ['12. Feb. 2026', '3. Mai 2026'],
    charges: ['0 Abbuchungen', '1 Abbuchung', '2 Abbuchungen'],
    trial: ['Testphase endet in 1 Tag', 'Testphase endet in 5 Tagen'],
    labels: ['Essen', 'Monatlich', '2 Wochen vorher'],
    card: ['Nutzt du Netflix noch?', /^Jährliche Verlängerung am /, 'Ja, behalten'],
  },
];

const plain = (text: string) => text.replace(/[\u00A0\u202F]/g, ' ');

describe.each(CASES)('a phone set to $tag', (c) => {
  beforeEach(async () => {
    (Localization.getLocales as jest.Mock).mockReturnValueOnce([
      { languageTag: c.tag, languageCode: c.language },
    ]);
    await syncLocale();
  });
  afterEach(async () => {
    await syncLocale(); // back to the English default
  });

  it('formats money and dates for its locale', () => {
    expect([appLanguage(), appLocale()]).toEqual([c.language, c.tag]);
    expect(plain(formatMoney(1234.5, c.currency))).toBe(c.money);
    expect(
      [new Date(2026, 1, 12), new Date(2026, 4, 3)].map((d) => plain(formatShortDate(d)))
    ).toEqual(c.dates);
    expect(monthLabel(2026, 8, 'short')).toBe(c.chartMonth);
  });

  it('picks the right plural', () => {
    expect([0, 1, 2].map((count) => t('calendar.charges', { count }))).toEqual(c.charges);
    expect([1, 5].map((count) => t('subs.trialEndsInDays', { count }))).toEqual(c.trial);
  });

  it('translates stored values', () => {
    expect([categoryLabel('Food'), cycleLabel('Monthly'), reminderLabel(14)]).toEqual(c.labels);
  });

  it('renders a card', async () => {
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
    for (const text of c.card) expect(screen.getByText(text)).toBeTruthy();
  });
});
