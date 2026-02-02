'use client';

import { useEffect } from 'react';

/**
 * Adds instant.page script for link preloading on hover.
 * This enhances navigation performance by preloading pages when users
 * hover over links, making subsequent navigation feel instant.
 *
 * Works alongside Next.js Link prefetching for comprehensive coverage.
 */
export function InstantPage() {
  useEffect(() => {
    // Don't load in development as it can interfere with HMR
    if (process.env.NODE_ENV === 'development') {
      return;
    }

    // Load instant.page script
    const script = document.createElement('script');
    script.src = 'https://instant.page/5.2.0';
    script.type = 'module';
    script.integrity = 'sha384-jnZyxPjiipYXnSU0ez8Mq3/ShQ6sJLp+3hoUQjyUZtni8nAXNgxKrvkzNc6B1tXU';
    script.crossOrigin = 'anonymous';
    document.body.appendChild(script);

    return () => {
      if (script.parentNode) {
        document.body.removeChild(script);
      }
    };
  }, []);

  return null;
}
