import React, { useState } from 'react';

import { CurrencySelectorModal } from '@/src/components/CurrencySelectorModal';
import { DropdownField } from '@/src/components/ui/DropdownField';
import { getCurrencySymbol } from '@/src/constants/currencies';

interface CurrencyFieldProps {
  /** ISO 4217 code, e.g. "EUR". */
  value: string;
  onChange: (code: string) => void;
  accessibilityLabel: string;
  disabled?: boolean;
  testID?: string;
}

/** A currency picked from the app's list: "EUR (€)", opening the currency picker. */
export function CurrencyField({
  value,
  onChange,
  accessibilityLabel,
  disabled,
  testID,
}: CurrencyFieldProps) {
  const [picking, setPicking] = useState(false);
  const symbol = getCurrencySymbol(value);
  return (
    <>
      <DropdownField
        value={symbol === value ? value : `${value} (${symbol})`}
        accessibilityLabel={accessibilityLabel}
        onPress={() => setPicking(true)}
        disabled={disabled}
        testID={testID}
      />
      <CurrencySelectorModal
        visible={picking}
        selectedCurrency={value}
        onSelect={(code) => {
          onChange(code);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}
