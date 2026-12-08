import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { PriceChangeModal } from '@/src/features/subscriptions/components/PriceChangeModal';
import type { PriceChangeOptions } from '@/src/features/subscriptions/priceHistory';

const pickerProps: {
  onChange: (e: { type: string }, date?: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
}[] = [];
jest.mock('@react-native-community/datetimepicker', () => {
  return function MockDateTimePicker(props: never) {
    pickerProps.push(props);
    return null;
  };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const fmt = (x: Date) => `${x.getMonth() + 1}/${x.getDate()}/${x.getFullYear()}`;
const OPTIONS: PriceChangeOptions = {
  shouldAsk: true,
  nextCharge: d(2026, 4, 10),
  earliestEffective: d(2025, 1, 11),
  latestEffective: d(2026, 3, 15),
};

async function open(options: PriceChangeOptions = OPTIONS) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  await render(
    <PriceChangeModal
      visible
      oldPriceLabel="$15.49"
      newPriceLabel="$17.99"
      options={options}
      formatDate={fmt}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
  return { onConfirm, onCancel };
}

beforeEach(() => {
  pickerProps.length = 0;
});

/** Picks "The price changed" and confirms it, to reach the date step. */
async function priceChanged() {
  await fireEvent.press(screen.getByTestId('priceChangeChanged'));
  await fireEvent.press(screen.getByTestId('priceChangeContinue'));
}

describe('PriceChangeModal', () => {
  it('"Fix a mistake" is only picked by a tap, and saved when confirmed', async () => {
    const { onConfirm } = await open();
    expect(screen.getByTestId('priceChangeContinue')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('priceChangeCorrection'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByTestId('priceChangeContinue')).toHaveTextContent('Fix past payments');
    await fireEvent.press(screen.getByTestId('priceChangeContinue'));
    expect(onConfirm).toHaveBeenCalledWith({ kind: 'correction' });
  });

  it('lets the answer be changed before it is confirmed', async () => {
    const { onConfirm } = await open();
    await fireEvent.press(screen.getByTestId('priceChangeCorrection'));
    await fireEvent.press(screen.getByTestId('priceChangeChanged'));
    expect(screen.getByTestId('priceChangeContinue')).toHaveTextContent('Continue');
    await fireEvent.press(screen.getByTestId('priceChangeContinue'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('When did it change?')).toBeTruthy();
  });

  it('"The price changed" -> next charge -> save', async () => {
    const { onConfirm } = await open();
    await priceChanged();
    expect(screen.getByText(/4\/10\/2026/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('priceChangeFromNextCharge'));
    await fireEvent.press(screen.getByTestId('priceChangeSave'));
    expect(onConfirm).toHaveBeenCalledWith({ kind: 'change', effectiveFrom: d(2026, 4, 10) });
  });

  it('an earlier date uses a picker bounded to the allowed range', async () => {
    const { onConfirm } = await open();
    await priceChanged();
    await fireEvent.press(screen.getByTestId('priceChangeFromEarlierDate'));
    const picker = pickerProps.at(-1)!;
    expect(picker.minimumDate).toEqual(d(2025, 1, 11));
    expect(picker.maximumDate).toEqual(d(2026, 3, 15));
    await act(async () => pickerProps.at(-1)!.onChange({ type: 'set' }, d(2026, 1, 10)));
    expect(screen.getByText('1/10/2026')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('priceChangeSave'));
    expect(onConfirm).toHaveBeenCalledWith({ kind: 'change', effectiveFrom: d(2026, 1, 10) });
  });

  it('keeps the picker onChange stable across re-renders (Android dialog)', async () => {
    await open();
    await priceChanged();
    await fireEvent.press(screen.getByTestId('priceChangeFromEarlierDate'));
    await fireEvent.press(screen.getByTestId('priceChangeFromNextCharge'));
    await fireEvent.press(screen.getByTestId('priceChangeFromEarlierDate'));
    expect(new Set(pickerProps.map((p) => p.onChange)).size).toBe(1);
  });

  it('Save is disabled until a date option is chosen', async () => {
    const { onConfirm } = await open();
    await priceChanged();
    await fireEvent.press(screen.getByTestId('priceChangeSave'));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('only offers the dates that are allowed', async () => {
    await open({ ...OPTIONS, nextCharge: null });
    await priceChanged();
    expect(screen.queryByTestId('priceChangeFromNextCharge')).toBeNull();
    expect(screen.getByTestId('priceChangeFromEarlierDate')).toBeTruthy();
  });

  it('hides "The price changed" when no effective date is possible', async () => {
    await open({ ...OPTIONS, nextCharge: null, earliestEffective: null });
    expect(screen.queryByTestId('priceChangeChanged')).toBeNull();
    expect(screen.getByTestId('priceChangeCorrection')).toBeTruthy();
  });

  it('closing cancels', async () => {
    const { onCancel } = await open();
    await fireEvent.press(screen.getByTestId('baseModalClose'));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('PriceChangeModal correction wording', () => {
  it('says only payments since the current price started change when history exists', async () => {
    await render(
      <PriceChangeModal
        visible
        oldPriceLabel="$15.49"
        newPriceLabel="$17.99"
        options={OPTIONS}
        correctionSince={d(2026, 1, 10)}
        formatDate={fmt}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    expect(
      screen.getByText(
        '$15.49 was wrong. Payments since 1/10/2026 become $17.99. Earlier recorded prices are kept.'
      )
    ).toBeTruthy();
  });

  it('says all past payments change when there is no history', async () => {
    await open();
    expect(screen.getByText('$15.49 was wrong. All past payments become $17.99.')).toBeTruthy();
  });
});
