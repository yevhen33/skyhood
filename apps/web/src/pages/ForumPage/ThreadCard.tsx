import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar, CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import type { CityWeather } from '../../api/openMeteo';
import { Icon } from '../../components/Icon/Icon';
import { CopyMessage } from '../../components/ShareButton/CopyMessage';
import { threadPath } from '../../config/forumPaths';
import { localizedPath } from '../../config/languagePaths';
import { useSectionName } from '../../hooks/useForum';
import { useShare } from '../../hooks/useShare';
import { useWrittenAt } from '../../hooks/useWrittenAt';
import { useLanguage, useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { authorName, type Audience, type ForumThread } from '../../lib/forumSchema';
import { formatTemperature } from '../../lib/format';
import { describeWeatherCode } from '../../lib/weatherCode';
import { actionClassName } from './actionClass';
import { AuthorLine } from './AuthorLine';
import { ForumText } from './ForumText';
import { HeartButton } from './HeartButton';

interface CityLinkProps {
  id: number;
  name: string;
  weather?: CityWeather;
  /** Only the temperature, in a small pill. */
  isShort?: boolean;
}

function CityLink({ id, name, weather, isShort }: CityLinkProps): ReactElement {
  const t = useT();
  const details = weather && [
    formatTemperature(weather.temperature),
    !isShort && describeWeatherCode(weather.weatherCode, t).label.toLowerCase()
  ];
  return (
    <Link
      to={`/search/${id}`}
      className={classNames(
        'inline-flex max-w-full items-center justify-self-start rounded-full bg-accent-soft text-sm font-medium text-accent',
        isShort ? 'gap-1 px-2 py-1' : 'gap-2 px-3 py-2',
        FOCUS_RING
      )}>
      <Icon name="location" size={16} className="shrink-0" />
      <span className="min-w-0 truncate">
        {name}
        {details && ` · ${details.filter(Boolean).join(', ')}`}
      </span>
    </Link>
  );
}

interface AudienceBadgeProps {
  audience: Audience;
  className: string;
}

/** Only where not everyone can read. */
function AudienceBadge({ audience, className }: AudienceBadgeProps): ReactElement | null {
  const text = usePageT().forum;
  if (audience === 'everyone') return null;
  return (
    <span
      className={classNames(
        'inline-flex shrink-0 items-center gap-1 rounded-full bg-sunken px-2 py-1 text-xs text-text-secondary',
        className
      )}>
      <Icon name="users" size={16} />
      {text.badges[audience]}
    </span>
  );
}

interface ThreadProps {
  thread: ForumThread;
  weather?: CityWeather;
}

/** A conversation in the list: what it's about and where, without the text. */
export function ThreadRow({ thread, weather }: ThreadProps): ReactElement {
  const text = usePageT().forum;
  const sectionNameOf = useSectionName();
  // What the list is sorted by: an old conversation with a new reply is on top.
  const time = useWrittenAt(thread.last_activity_at);
  const name = authorName(thread, text.nameless);
  const path = threadPath(thread.id);
  const details = [name, sectionNameOf(thread.topic)].filter(Boolean).join(' · ');
  return (
    <li>
      <article className="flex gap-3 py-3">
        <Avatar value={thread.avatar} name={name} size="sm" />
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-base font-medium wrap-anywhere">
            <Link to={path} className={classNames('hover:text-accent', FOCUS_RING)}>
              {thread.title}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm wrap-anywhere text-text-muted">
            {details} · <time dateTime={thread.last_activity_at}>{time}</time>
            {thread.audience !== 'everyone' && ` · ${text.badges[thread.audience]}`}
          </p>
          {thread.hidden && <p className="text-sm text-danger">{text.hidden}</p>}
          {/* The buttons are taller than they look, for the thumb. */}
          <div className="-mb-2 flex flex-wrap items-center gap-x-4">
            {thread.place_id !== null && thread.place_name !== null && (
              <CityLink isShort id={thread.place_id} name={thread.place_name} weather={weather} />
            )}
            <div className="flex">
              <HeartButton kind="thread" content={thread} />
              <Link
                to={path}
                aria-label={text.repliesCount(thread.replies)}
                className={actionClassName()}>
                <Icon name="chat" size={20} />
                {thread.replies > 0 && thread.replies}
              </Link>
            </div>
          </div>
        </div>
      </article>
    </li>
  );
}

interface ThreadCardProps extends ThreadProps {
  menu?: ReactNode;
}

/** A conversation on its own page. */
export function ThreadCard({ thread, weather, menu }: ThreadCardProps): ReactElement {
  const t = useT();
  const text = usePageT().forum;
  const language = useLanguage();
  const sectionNameOf = useSectionName();
  const [copyState, share] = useShare(
    thread.title,
    new URL(localizedPath(threadPath(thread.id), language), window.location.origin).href
  );
  return (
    <article className={classNames(CARD, 'grid gap-3 p-4 md:p-6')}>
      <AuthorLine content={thread} before={sectionNameOf(thread.topic)}>
        {/* On phones there is no room for it next to the name. */}
        <AudienceBadge audience={thread.audience} className="max-sm:hidden" />
        {menu}
      </AuthorLine>
      <h1 className="text-xl wrap-anywhere">{thread.title}</h1>
      <ForumText text={thread.body} />
      <AudienceBadge audience={thread.audience} className="justify-self-start sm:hidden" />
      {thread.hidden && <p className="text-sm text-danger">{text.hidden}</p>}
      {thread.place_id !== null && thread.place_name !== null && (
        <CityLink id={thread.place_id} name={thread.place_name} weather={weather} />
      )}
      <div className="-mb-2 flex items-center gap-2">
        <HeartButton kind="thread" content={thread} />
        {/* The others couldn't open the link. */}
        {thread.audience === 'everyone' && !thread.hidden && (
          <button
            type="button"
            aria-label={t.places.share}
            title={t.places.share}
            onClick={() => void share()}
            className={actionClassName()}>
            <Icon name={copyState === 'copied' ? 'check' : 'share'} size={20} />
          </button>
        )}
      </div>
      <CopyMessage state={copyState} />
    </article>
  );
}
