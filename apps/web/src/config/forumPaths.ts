// Apart from src/api/forum.ts, which loads with the forum: the footer is on every page.

export const FORUM_PATH = '/forum';
export const NEW_THREAD_PATH = `${FORUM_PATH}/new`;

/** Names the news that a new conversation is about. In the address, so that it outlives a sign-in. */
export const NEWS_PARAM = 'news';
export const newsThreadPath = (postId: number): string =>
  `${NEW_THREAD_PATH}?${NEWS_PARAM}=${postId}`;

export const threadPath = (id: string): string => `${FORUM_PATH}/${id}`;

/** A list of one section, or of all. */
export const sectionPath = (section: string | null): string =>
  section === null ? FORUM_PATH : `${FORUM_PATH}?topic=${section}`;

/** The list and every page below it. */
export const isForumPath = (path: string): boolean =>
  path === FORUM_PATH || path.startsWith(`${FORUM_PATH}/`);
