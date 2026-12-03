import { useNavigation } from 'expo-router';
import { startTransition, useLayoutEffect, useState } from 'react';
import { Platform } from 'react-native';

type StackEvents = {
  addListener(
    event: 'transitionEnd',
    listener: (e: { data: { closing: boolean } }) => void
  ): () => void;
};

/** Show secondary editor content after the native push. Direct entry and
 * stacks without animations may not deliver an opening transition event. */
export function useEditorTransition() {
  const navigation = useNavigation<StackEvents>();
  const [ready, setReady] = useState(Platform.OS === 'web');

  useLayoutEffect(() => {
    if (ready) return;
    const reveal = () => startTransition(() => setReady(true));
    const timer = setTimeout(reveal, 450);
    const unsubscribe = navigation.addListener('transitionEnd', ({ data }) => {
      if (!data.closing) {
        clearTimeout(timer);
        reveal();
      }
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [navigation, ready]);

  return ready;
}
