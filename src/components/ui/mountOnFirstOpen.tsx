import React, { useState } from 'react';

/** Skip a closed picker's hooks and list construction on screen entry. After the
 * first open, keep forwarding visibility so the native dismissal can finish. */
export function mountOnFirstOpen<P extends { visible: boolean }>(Picker: React.ComponentType<P>) {
  return function OnDemandPicker(props: P) {
    const [opened, setOpened] = useState(props.visible);
    if (!opened) {
      if (!props.visible) return null;
      setOpened(true);
    }
    return <Picker {...props} />;
  };
}
