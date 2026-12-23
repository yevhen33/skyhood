'use client';

import type { ReactElement } from 'react';
import { Button } from '@skyhood/ui';

interface RetryButtonProps {
  label: string;
}

/** Loads the address in the bar again, which is still the page the visitor wanted. */
export function RetryButton({ label }: RetryButtonProps): ReactElement {
  return <Button onClick={() => window.location.reload()}>{label}</Button>;
}
