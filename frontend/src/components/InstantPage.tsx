'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Adds instant.page script for link preloading on hover.
 * This enhances navigation performance by preloading pages when users
 * hover over links, making subsequent navigation feel instant.
 *
 * Works alongside Next.js Link prefetching for comprehensive coverage.
 */
export function InstantPage() {
  const pathname = usePathname();

  useEffect(() => {
    // Don't load in development as it can interfere with HMR
    if (process.env.NODE_ENV === 'development' || pathname?.startsWith('/app')) {
      return;
    }

    // Load instant.page script
    const script = document.createElement('script');
    script.src = 'https://instant.page/5.2.0';
    script.type = 'module';
    script.integrity = 'sha384-jnZyxPjiipYXnSU0ygqeac2q7CVYMbh84q0uHVRRxEtvFPiQYbXWUorga2aqZJ0z';
    script.crossOrigin = 'anonymous';
    document.body.appendChild(script);

    return () => {
      if (script.parentNode) {
        document.body.removeChild(script);
      }
    };
  }, [pathname]);

  return null;
}
