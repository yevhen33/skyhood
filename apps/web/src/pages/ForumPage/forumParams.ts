import { FORUM_PATH } from '../../api/forum';
import { SCOPES, TOPICS, type Scope, type Topic } from '../../lib/forumSchema';

export interface FeedFilter {
  scope: Scope;
  topic: Topic | null;
}

/** The filter is in the address, so that "Back" from a conversation returns to the same list. */
export function parseFilter(params: URLSearchParams): FeedFilter {
  return {
    scope: SCOPES.find(scope => scope === params.get('scope')) ?? 'all',
    topic: TOPICS.find(topic => topic === params.get('topic')) ?? null
  };
}

export function filterPath({ scope, topic }: FeedFilter): string {
  const params = new URLSearchParams();
  if (scope !== 'all') params.set('scope', scope);
  if (topic) params.set('topic', topic);
  // Not `size`, which Safari 16 doesn't have.
  const query = params.toString();
  return query ? `${FORUM_PATH}?${query}` : FORUM_PATH;
}
