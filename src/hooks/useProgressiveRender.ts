import { useEffect, useState } from 'react';

/**
 * False on a screen's first render, true one tick later. A pushed screen
 * can't start sliding in until its first render is done, so render something
 * light first (a placeholder shaped like the content) and the full content
 * once this is true: the slide starts at once and the content arrives during
 * it. Put the heavy work (big lists, sums over every payment) in the part
 * that waits, so it doesn't run before the slide either.
 */
export function useProgressiveRender(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 0);
    return () => clearTimeout(timer);
  }, []);

  return ready;
}
