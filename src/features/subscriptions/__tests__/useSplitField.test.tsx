import { act, renderHook } from '@testing-library/react-native';

import { useSplitField } from '@/src/features/subscriptions/hooks/useSplitField';

describe('useSplitField', () => {
  it('starts off for a new subscription and builds an equal split', async () => {
    const { result } = await renderHook(() => useSplitField(null));
    expect(result.current.split).toBeNull();
    await act(async () => result.current.setIsSplit(true));
    expect(result.current.split).toEqual({ people: 2, myPercent: null });
    await act(async () => result.current.setPeople(25));
    expect(result.current.people).toBe(20);
    await act(async () => result.current.setPeople(0));
    expect(result.current.people).toBe(2);
  });

  it('loads an existing split and reports changes against it', async () => {
    const existing = { split: { people: 3, myPercent: 40 } };
    const { result } = await renderHook(() => useSplitField(existing));
    expect(result.current).toMatchObject({
      isSplit: true,
      people: 3,
      custom: true,
      percentText: '40',
      changed: false,
    });
    await act(async () => result.current.setPercentText('50'));
    expect(result.current.split).toEqual({ people: 3, myPercent: 50 });
    expect(result.current.changed).toBe(true);
    // Switching off keeps the numbers for switching back on.
    await act(async () => result.current.setIsSplit(false));
    expect(result.current.split).toBeNull();
    await act(async () => result.current.setIsSplit(true));
    expect(result.current.split).toEqual({ people: 3, myPercent: 50 });
  });

  it('blocks a custom share outside 1-99', async () => {
    const { result } = await renderHook(() => useSplitField(null));
    await act(async () => {
      result.current.setIsSplit(true);
      result.current.setCustom(true);
    });
    for (const bad of ['', '0', '100', '12.5', 'x']) {
      await act(async () => result.current.setPercentText(bad));
      expect(result.current.error).toBe('Your share must be a whole number from 1 to 99%.');
      expect(result.current.split).toBeNull();
    }
    await act(async () => result.current.setPercentText('99'));
    expect(result.current.error).toBeNull();
  });
});
