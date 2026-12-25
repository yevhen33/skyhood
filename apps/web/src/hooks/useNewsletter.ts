import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loadNewsletterConsent, saveNewsletterConsent } from '../api/newsletter';
import { useLanguage } from '../i18n';
import { PEOPLE_QUERY_KEY } from './usePeople';

// Under the people key: signing out forgets it.
const newsletterKey = (me: string) => [...PEOPLE_QUERY_KEY, 'newsletter', me];

export function useNewsletterConsent(me: string) {
  return useQuery({ queryKey: newsletterKey(me), queryFn: () => loadNewsletterConsent(me) });
}

export function useSaveNewsletterConsent(me: string) {
  const queryClient = useQueryClient();
  const language = useLanguage();
  return useMutation({
    mutationFn: (isAgreed: boolean) => saveNewsletterConsent(me, isAgreed, language),
    onSuccess: (_result, isAgreed) => queryClient.setQueryData(newsletterKey(me), isAgreed)
  });
}
