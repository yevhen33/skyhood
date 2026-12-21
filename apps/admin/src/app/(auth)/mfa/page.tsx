import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { AuthCard } from '@/components/AuthCard';
import { MfaSetup, MfaVerify } from '@/components/MfaForms';
import { SignOutButton } from '@/components/SignOutButton';
import { getMessages } from '@/i18n';
import { createClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).mfa.verifyTitle };
}

export default async function MfaPage(): Promise<ReactElement> {
  const [text, supabase] = await Promise.all([getMessages(), createClient()]);
  const { data } = await supabase.auth.mfa.listFactors();
  const hasFactor = data?.totp.some(factor => factor.status === 'verified') ?? false;
  return hasFactor ? (
    <AuthCard title={text.mfa.verifyTitle} lead={text.mfa.verifyLead}>
      <MfaVerify text={text.mfa} />
      <SignOutButton label={text.signOut} variant="text" />
    </AuthCard>
  ) : (
    <AuthCard title={text.mfa.setupTitle} lead={text.mfa.setupLead}>
      <MfaSetup text={text.mfa} />
      <SignOutButton label={text.signOut} variant="text" />
    </AuthCard>
  );
}
