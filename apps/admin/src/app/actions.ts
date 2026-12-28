'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { CALLBACK_PATH, SIGN_IN_PATH } from '@/lib/gate';
import { svgDataUrl } from '@/lib/qr';
import { createClient } from '@/lib/supabase/server';
import { THEME_COOKIE, parseTheme } from '@/lib/theme';

export async function signIn(): Promise<void> {
  // Server actions are only accepted from our own origin, so it is safe to build the return address from it.
  const origin = (await headers()).get('origin');
  const supabase = await createClient();
  const { data, error } = origin
    ? await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${origin}${CALLBACK_PATH}` }
      })
    : { data: null, error: true };
  if (error || !data?.url) redirect(`${SIGN_IN_PATH}?failed=1`);
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // This browser only: signing out here shouldn't end the staff member's other sessions.
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) console.error('Sign-out failed', error.code);
  redirect(SIGN_IN_PATH);
}

export async function setTheme(value: string): Promise<void> {
  const theme = parseTheme(value);
  (await cookies()).set(THEME_COOKIE, theme, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 365,
    path: '/'
  });
}

export type MfaStatus = 'idle' | 'enrolled' | 'wrong_code' | 'failed';

export interface MfaState {
  status: MfaStatus;
  /** Only while setting up: the new factor and how to add it to the app. */
  factorId?: string;
  qrCode?: string;
  secret?: string;
}

const CODE = /^\d{6}$/;

/** A fresh factor each time: an unfinished setup leaves nothing behind. */
export async function startMfaSetup(): Promise<MfaState> {
  const supabase = await createClient();
  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) return { status: 'failed' };
  for (const factor of factors.data.all) {
    if (factor.factor_type === 'totp' && factor.status === 'unverified') {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Skyhood Admin',
    friendlyName: 'Authenticator app'
  });
  if (error) return { status: 'failed' };
  return {
    status: 'enrolled',
    factorId: data.id,
    qrCode: svgDataUrl(data.totp.qr_code),
    secret: data.totp.secret
  };
}

async function checkCode(factorId: string | undefined, formData: FormData): Promise<MfaStatus> {
  const code = String(formData.get('code') ?? '').replace(/\s/g, '');
  if (!factorId || !CODE.test(code)) return 'wrong_code';
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (!error) return 'idle';
  return error.code === 'mfa_verification_failed' || error.code === 'mfa_challenge_expired'
    ? 'wrong_code'
    : 'failed';
}

export async function confirmMfaSetup(_state: MfaState, formData: FormData): Promise<MfaState> {
  // The person's own unverified factor: Supabase accepts no other.
  const factorId = String(formData.get('factorId') ?? '') || undefined;
  const status = await checkCode(factorId, formData);
  if (status === 'idle') redirect('/');
  return { factorId, status: status === 'wrong_code' ? 'wrong_code' : 'failed' };
}

export async function verifyMfa(_state: MfaState, formData: FormData): Promise<MfaState> {
  const supabase = await createClient();
  const factors = await supabase.auth.mfa.listFactors();
  // Not a wrong code: the code wasn't looked at.
  if (factors.error) return { status: 'failed' };
  const factor = factors.data.totp.find(item => item.status === 'verified');
  const status = await checkCode(factor?.id, formData);
  if (status === 'idle') redirect('/');
  return { status };
}
