import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { signIn } from '@/app/actions';
import { AuthCard } from '@/components/AuthCard';
import { getMessages } from '@/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).signIn.title };
}

interface SignInPageProps {
  searchParams: Promise<{ failed?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps): Promise<ReactElement> {
  const [text, { failed }] = await Promise.all([getMessages(), searchParams]);
  return (
    <AuthCard title={text.signIn.title} lead={text.signIn.lead}>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {text.signIn.failed}
        </p>
      )}
      <form action={signIn}>
        <Button type="submit" className="w-full">
          {text.signIn.google}
        </Button>
      </form>
    </AuthCard>
  );
}
