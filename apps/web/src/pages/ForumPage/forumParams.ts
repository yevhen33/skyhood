import { FORUM_PATH } from '../../config/forumPaths';
import { SCOPES, type Scope } from '../../lib/forumSchema';

export interface FeedFilter {
  scope: Scope;
  /** The address of a section. */
  topic: string | null;
}

const SECTION = /^[a-z0-9-]{1,44}$/;

/** The filter is in the address, so that "Back" from a conversation returns to the same list. */
export function parseFilter(params: URLSearchParams): FeedFilter {
  const topic = params.get('topic');
  return {
    scope: SCOPES.find(scope => scope === params.get('scope')) ?? 'all',
    topic: topic && SECTION.test(topic) ? topic : null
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
