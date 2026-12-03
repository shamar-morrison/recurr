import { Alert, Platform } from 'react-native';

import { confirmAsync } from '@/src/utils/confirm';

const originalOS = Platform.OS;
afterEach(() => {
  Object.defineProperty(Platform, 'OS', { value: originalOS });
  jest.restoreAllMocks();
});

describe('confirmAsync', () => {
  it('native: resolves true on confirm, false on cancel and on dismiss', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const pick = (index: number | 'dismiss') =>
      alert.mockImplementationOnce((_t, _m, buttons, options) => {
        if (index === 'dismiss') options?.onDismiss?.();
        else buttons?.[index]?.onPress?.();
      });
    pick(1);
    expect(await confirmAsync('Over budget', 'msg', 'Save anyway')).toBe(true);
    pick(0);
    expect(await confirmAsync('Over budget', 'msg', 'Save anyway')).toBe(false);
    pick('dismiss');
    expect(await confirmAsync('Over budget', 'msg', 'Save anyway')).toBe(false);
  });

  it('web: uses window.confirm (Alert.alert is a no-op there)', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web' });
    const confirmFn = jest.fn(() => true);
    (globalThis as { window?: unknown }).window = { confirm: confirmFn };
    expect(await confirmAsync('Over budget', 'msg', 'Save anyway')).toBe(true);
    expect(confirmFn).toHaveBeenCalledWith('Over budget\n\nmsg');
    confirmFn.mockReturnValueOnce(false);
    expect(await confirmAsync('Over budget', 'msg', 'Save anyway')).toBe(false);
  });
});
