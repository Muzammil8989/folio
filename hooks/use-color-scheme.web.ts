import { useColorScheme as useNWColorScheme } from 'nativewind';
import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * Same rule as the native hook (the in-app theme wins, "system" follows the
 * device), so inline colours match the `dark:` classes. Before hydration it
 * returns 'light' to match the statically rendered HTML.
 */
export function useColorScheme() {
  const [hasHydrated, setHasHydrated] = useState(false);
  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const { colorScheme } = useNWColorScheme();
  const systemColorScheme = useRNColorScheme();

  if (!hasHydrated) return 'light';
  if (!colorScheme || (colorScheme as string) === 'system') return systemColorScheme ?? 'light';
  return colorScheme;
}
