import { useEffect } from 'react';
import { useAetherStore } from '../store/useAetherStore';

/**
 * Synchronizes OS-level `prefers-reduced-motion` preference into the store
 * and cleans up the listener on unmount.
 */
export function useReducedMotionSync(): void {
  const setReducedMotion = useAetherStore((state) => state.setReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, [setReducedMotion]);
}
