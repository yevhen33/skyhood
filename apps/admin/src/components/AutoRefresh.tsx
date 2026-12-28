'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { startAutoRefresh } from '@/lib/autoRefresh';

/**
 * Keeps the numbers in the menu current. Next.js keeps a layout as it is between pages, so an open
 * panel would never show that something new came in.
 */
export function AutoRefresh(): null {
  const router = useRouter();
  useEffect(() => startAutoRefresh(document, () => router.refresh()), [router]);
  return null;
}
