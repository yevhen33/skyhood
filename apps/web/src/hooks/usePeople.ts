import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  changeConnection,
  loadConnections,
  reportPerson,
  searchPeople,
  type PeopleAction,
  type ReportReason
} from '../api/people';
import { reportContent, type ContentKind } from '../api/forum';
import { reportError } from '../lib/monitoring';
import { isUnexpectedQueryError } from '../app/queryClient';

// Not among the persisted queries (queryClient.ts): names of friends stay out of the browser's storage.
export const PEOPLE_QUERY_KEY = ['people'];
/** Here, not in useAlerts.ts: signing out needs it without the rest. */
export const ALERTS_QUERY_KEY = [...PEOPLE_QUERY_KEY, 'alerts'];

export function useConnections(me: string) {
  return useQuery({
    queryKey: [...PEOPLE_QUERY_KEY, me],
    queryFn: loadConnections,
    // Requests arrive while the tab is in the background.
    refetchOnWindowFocus: true
  });
}

/** Searches when asked, not on every key: the database counts searches. */
export function useSearchPeople() {
  return useMutation({ mutationFn: searchPeople });
}

export interface PeopleChange {
  action: PeopleAction;
  person: string;
}

export function useChangeConnection(me: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, person }: PeopleChange) => changeConnection(action, me, person),
    onError: error => {
      if (isUnexpectedQueryError(error)) reportError('Failed to change a connection', error);
    },
    // After an error too: it often means that the other person was faster.
    onSettled: () => queryClient.invalidateQueries({ queryKey: PEOPLE_QUERY_KEY })
  });
}

export interface Report {
  person: string;
  /** What they wrote on the forum; without it the report is about the person. */
  content?: { kind: ContentKind; id: string };
  reason: ReportReason;
  details: string;
  block: boolean;
}

export function useReportPerson(me: string) {
  const queryClient = useQueryClient();
  // Blocking the author takes the conversation off the page, and the dialog with it. So the forum is read
  // again only once the answer in the dialog has been seen.
  const isOpen = useRef(false);
  const isOutdated = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
      if (isOutdated.current) void queryClient.invalidateQueries({ queryKey: PEOPLE_QUERY_KEY });
    };
  }, [queryClient]);
  return useMutation({
    mutationFn: async ({ person, content, reason, details, block }: Report) => {
      if (content) await reportContent(content.kind, content.id, reason, details);
      else await reportPerson(person, reason, details);
      if (block) await changeConnection('block', me, person);
    },
    onError: error => {
      if (isUnexpectedQueryError(error)) reportError('Failed to send a report', error);
    },
    onSettled: (_data, _error, { content }) => {
      if (content && isOpen.current) {
        isOutdated.current = true;
        return;
      }
      return queryClient.invalidateQueries({ queryKey: PEOPLE_QUERY_KEY });
    }
  });
}
