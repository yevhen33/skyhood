import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { CARD, classNames, FOCUS_RING, TEXT_LINK } from '@skyhood/ui';
import { Icon } from '../../components/Icon/Icon';
import { newsThreadPath } from '../../config/forumPaths';
import { useLanguage, useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { isForumEnabled } from '../../lib/accounts';
import type { NewsHeadline, NewsPost, NewsResponse } from '../../lib/newsSchema';
import { newsDay } from '../../lib/newsText';

interface PostsProps {
  posts: NewsPost[];
  /** The heading of the list; each post has a heading below it. */
  title: string;
}

/** Short news written by Skyhood. */
export function Posts({ posts, title }: PostsProps): ReactElement {
  const t = useT();
  const text = usePageT().news;
  const language = useLanguage();
  const hasForum = isForumEnabled();
  return (
    <section aria-labelledby="news-posts" className={classNames(CARD, 'px-5 pt-4 md:px-6')}>
      <h2 id="news-posts" className="text-lg font-medium">
        {title}
      </h2>
      <ul className="divide-y divide-border">
        {posts.map(({ id, titles, bodies, time, url }) => (
          <li key={id} className="grid justify-items-start gap-2 py-4">
            <h3 className="font-medium wrap-anywhere">{titles[language]}</h3>
            <p className="wrap-anywhere whitespace-pre-line text-text-secondary">
              {bodies[language]}
            </p>
            {(url || hasForum) && (
              <p className="flex flex-wrap gap-x-6 gap-y-2">
                {url && (
                  <a href={url} target="_blank" rel="noreferrer" className={TEXT_LINK}>
                    {text.readMore}
                    <span className="sr-only">
                      : {titles[language]}. {t.common.opensInNewTab}
                    </span>
                  </a>
                )}
                {hasForum && (
                  <Link to={newsThreadPath(id)} className={TEXT_LINK}>
                    {text.discuss}
                    <span className="sr-only">: {titles[language]}</span>
                  </Link>
                )}
              </p>
            )}
            <time dateTime={time} className="text-sm text-text-muted">
              {newsDay(time, t)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Headlines({ headlines }: { headlines: NewsHeadline[] }): ReactElement {
  const t = useT();
  const text = usePageT().news;
  return (
    <section aria-labelledby="news-headlines" className={classNames(CARD, 'px-5 pt-4 md:px-6')}>
      <h2 id="news-headlines" className="text-lg font-medium">
        {text.otherSites}
      </h2>
      <ul className="divide-y divide-border">
        {headlines.map(({ url, title, source, time }) => (
          <li key={`${source} ${url}`}>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className={classNames(
                'group -mx-2 flex items-center gap-4 rounded-md px-2 py-4 transition-colors hover:bg-sunken',
                FOCUS_RING
              )}>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="font-medium wrap-anywhere">{title}</span>
                <span className="text-sm text-text-muted">
                  {source} · <time dateTime={time}>{newsDay(time, t)}</time>
                </span>
                <span className="sr-only">{t.common.opensInNewTab}</span>
              </span>
              <Icon name="chevron" size={16} className="shrink-0 text-text-muted" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SectionNewsProps {
  news: NewsResponse;
  section: string;
  name: string;
}

/** Everything in one section that an admin has opened (#387). */
export function SectionNews({ news, section, name }: SectionNewsProps): ReactElement {
  const posts = (news.posts ?? []).filter(post => post.section === section);
  const headlines = (news.headlines ?? []).filter(headline => headline.section === section);
  return (
    <>
      {posts.length > 0 && <Posts posts={posts} title={name} />}
      {headlines.length > 0 && <Headlines headlines={headlines} />}
    </>
  );
}
