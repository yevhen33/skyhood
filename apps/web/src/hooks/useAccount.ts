import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteAccount,
  loadAccount,
  onSignedOut,
  signInWithGoogle,
  signOut,
  updateProfile,
  type Account
} from '../api/account';
import type { ProfileFormValues } from '../lib/profileSchema';

// Not among the persisted queries (queryClient.ts): the profile is never written to the browser.
const ACCOUNT_QUERY_KEY = ['account'];
const SIGNED_OUT: Account = { signedIn: false, signInFailed: false };

export function useAccount() {
  const queryClient = useQueryClient();

  useEffect(
    () => onSignedOut(() => queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, SIGNED_OUT)),
    [queryClient]
  );

  return useQuery({ queryKey: ACCOUNT_QUERY_KEY, queryFn: loadAccount });
}

export function useSignIn() {
  return useMutation({ mutationFn: signInWithGoogle });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOut,
    onSuccess: () => queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, SIGNED_OUT)
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => queryClient.setQueryData<Account>(ACCOUNT_QUERY_KEY, SIGNED_OUT)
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
