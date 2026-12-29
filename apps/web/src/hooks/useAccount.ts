import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  deleteAccount,
  loadAccount,
  onUserChange,
  signInWithGoogle,
  signOut,
  updateAvatar,
  updateProfile,
  updateVisibility,
  type Account
} from '../api/account';
import { removePushDevice } from '../api/alerts';
import { useLanguage } from '../i18n';
import { reportError } from '../lib/monitoring';
import { forgetSync } from '../store/syncStore';
import { dropLeftoverPush } from '../lib/leftoverPush';
import { currentPushEndpoint, unsubscribeFromPush } from '../lib/push';
import type { ProfileFormValues, Visibility } from '../lib/profileSchema';
import { ALERTS_QUERY_KEY, PEOPLE_QUERY_KEY } from './usePeople';

// Not among the persisted queries (queryClient.ts): the profile is never written to the browser.
const ACCOUNT_QUERY_KEY = ['account'];
const SIGNED_OUT: Account = { signedIn: false, signInFailed: false };

function forgetAccount(queryClient: QueryClient): void {
  queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, SIGNED_OUT);
  queryClient.removeQueries({ queryKey: PEOPLE_QUERY_KEY });
}

export function useAccount() {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      onUserChange(id => {
        if (id === null) {
          forgetAccount(queryClient);
          return;
        }
        // Someone signed in in another tab, maybe someone else.
        const known = queryClient.getQueryData<Account>(ACCOUNT_QUERY_KEY);
        if (!known || (known.signedIn && known.id === id)) return;
        forgetAccount(queryClient);
        void queryClient.invalidateQueries({ queryKey: ACCOUNT_QUERY_KEY });
      }),
    [queryClient]
  );

  const account = useQuery({ queryKey: ACCOUNT_QUERY_KEY, queryFn: loadAccount });

  const isSignedOut = account.data?.signedIn === false;
  useEffect(() => {
    if (!isSignedOut) return;
    dropLeftoverPush().catch((error: unknown) =>
      reportError('Failed to stop the weather warnings', error)
    );
  }, [isSignedOut]);

  return account;
}

/** The person has read that the sign-in failed: the next page mustn't say it again. */
export function useForgetSignInFailure(): () => void {
  const queryClient = useQueryClient();
  return () => queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, SIGNED_OUT);
}

export function useSignIn() {
  return useMutation({ mutationFn: (path: string) => signInWithGoogle(path) });
}

const DISCONNECT_TIMEOUT_MS = 3000;

/**
 * The weather warnings of the account stop coming to this browser. A failure is no reason to stay
 * signed in, nor is a network that never answers: either of the two steps is enough, and
 * dropLeftoverPush() tries again at the next start.
 */
async function disconnectPush(): Promise<void> {
  const disconnect = async () => {
    const endpoint = await currentPushEndpoint().catch(() => null);
    if (endpoint) await Promise.allSettled([removePushDevice(endpoint), unsubscribeFromPush()]);
  };
  await Promise.race([
    disconnect(),
    new Promise(resolve => setTimeout(resolve, DISCONNECT_TIMEOUT_MS))
  ]);
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await disconnectPush();
      await signOut();
      forgetSync();
    },
    onSuccess: () => forgetAccount(queryClient),
    // Still signed in, but this browser gets no warnings any more: their card has to say so.
    // Not awaited: the failure is shown at once.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ALERTS_QUERY_KEY });
    }
  });
}

export function useDeleteAccount() {
  const language = useLanguage();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await deleteAccount(language);
      // The database has already deleted its address.
      await unsubscribeFromPush().catch(() => {});
      forgetSync();
    },
    onSuccess: () => forgetAccount(queryClient)
  });
}

export function useUpdateProfile(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: ProfileFormValues) => updateProfile(id, values),
    onSuccess: profile =>
      queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, account =>
        account?.signedIn && account.id === id ? { ...account, profile } : account
      )
  });
}

export function useUpdateAvatar(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (avatar: string | null) => updateAvatar(id, avatar),
    onSuccess: profile =>
      queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, account =>
        account?.signedIn && account.id === id ? { ...account, profile } : account
      )
  });
}

export function useUpdateVisibility(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (visibility: Visibility) => updateVisibility(id, visibility),
    onSuccess: profile =>
      queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, account =>
        account?.signedIn && account.id === id ? { ...account, profile } : account
      )
  });
}
