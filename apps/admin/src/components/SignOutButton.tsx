import type { ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { signOut } from '@/app/actions';

interface SignOutButtonProps {
  label: string;
  variant?: 'secondary' | 'text';
}

export function SignOutButton({ label, variant = 'secondary' }: SignOutButtonProps): ReactElement {
  return (
    <form action={signOut}>
      <Button type="submit" variant={variant}>
        {label}
      </Button>
    </form>
  );
}
