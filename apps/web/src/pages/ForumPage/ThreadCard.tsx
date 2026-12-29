import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router';
import { CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import type { CityWeather } from '../../api/openMeteo';
import { Icon } from '../../components/Icon/Icon';
import { CopyMessage } from '../../components/ShareButton/CopyMessage';
import { threadPath } from '../../config/forumPaths';
import { localizedPath } from '../../config/languagePaths';
import { useSectionName } from '../../hooks/useForum';
import { useShare } from '../../hooks/useShare';
import { useLanguage, useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import type { Audience, ForumThread } from '../../lib/forumSchema';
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
}

function CityLink({ id, name, weather }: CityLinkProps): ReactElement {
  const t = useT();
  const details = weather && [
    formatTemperature(weather.temperature),
    describeWeatherCode(weather.weatherCode, t).label.toLowerCase()
  ];
  return (
    <Link
      to={`/search/${id}`}
      className={classNames(
        'inline-flex max-w-full items-center gap-2 justify-self-start rounded-full bg-accent-soft px-3 py-2 text-sm font-medium text-accent',
        FOCUS_RING
      )}>
      <Icon name="location" size={16} className="shrink-0" />
      <span className="min-w-0 truncate">
        {name}
        {details && ` · ${details.join(', ')}`}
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

interface ThreadCardProps {
  thread: ForumThread;
  weather?: CityWeather;
  /** The page of this conversation: the whole text, and no link to itself. */
  isOpen?: boolean;
  menu?: ReactNode;
}

export function ThreadCard({ thread, weather, isOpen, menu }: ThreadCardProps): ReactElement {
  const t = useT();
  const text = usePageT().forum;
  const language = useLanguage();
  const sectionNameOf = useSectionName();
  const path = threadPath(thread.id);
  const [copyState, share] = useShare(
    thread.title,
    new URL(localizedPath(path, language), window.location.origin).href
  );
  return (
    <article className={classNames(CARD, 'grid gap-3 p-4 md:p-6')}>
      <AuthorLine content={thread} before={sectionNameOf(thread.topic)}>
        {/* On phones there is no room for it next to the name. */}
        <AudienceBadge audience={thread.audience} className="max-sm:hidden" />
        {menu}
      </AuthorLine>
      {isOpen ? (
        <h1 className="text-xl wrap-anywhere">{thread.title}</h1>
      ) : (
        <h2 className="font-sans text-lg font-medium wrap-anywhere">
          <Link to={path} className={classNames('hover:text-accent', FOCUS_RING)}>
            {thread.title}
          </Link>
        </h2>
      )}
      {isOpen ? (
        <ForumText text={thread.body} />
      ) : (
        // Without links: the feed has only the beginning of the text, which may end inside an address.
        <p className="line-clamp-3 wrap-anywhere whitespace-pre-line text-text-secondary">
          {thread.body}
        </p>
      )}
      <AudienceBadge audience={thread.audience} className="justify-self-start sm:hidden" />
      {thread.hidden && <p className="text-sm text-danger">{text.hidden}</p>}
      {thread.place_id !== null && thread.place_name !== null && (
        <CityLink id={thread.place_id} name={thread.place_name} weather={weather} />
      )}
      <div className="-mb-2 flex items-center gap-2">
        <HeartButton kind="thread" content={thread} />
        {!isOpen && (
          <Link
            to={path}
            aria-label={text.repliesCount(thread.replies)}
            className={actionClassName()}>
            <Icon name="chat" size={20} />
            {thread.replies > 0 && thread.replies}
          </Link>
        )}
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
