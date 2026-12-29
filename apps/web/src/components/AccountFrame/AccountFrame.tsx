import type { ReactElement, ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Avatar, Button, CARD, classNames, FOCUS_RING, TEXT_LINK } from '@skyhood/ui';
import { ACCOUNT_PATH, SETTINGS_PATH, type SignedIn } from '../../api/account';
import { FORUM_PATH } from '../../api/forum';
import { FRIENDS_PATH } from '../../api/people';
import { useAccount, useSignIn } from '../../hooks/useAccount';
import { useConnections } from '../../hooks/usePeople';
import { useMediaQuery, WIDE_QUERY } from '../../hooks/useMediaQuery';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { isForumEnabled } from '../../lib/accounts';
import { isPushEnabled } from '../../lib/push';
import { ErrorState } from '../ErrorState/ErrorState';
import { Icon } from '../Icon/Icon';
import { Notice } from '../Notice/Notice';
import { TextPage } from '../TextPage/TextPage';
import { SignOutButton } from './SignOutButton';

function SignIn({ signInFailed }: { signInFailed: boolean }): ReactElement {
  const text = usePageT().account;
  const signIn = useSignIn();
  // An invite link has to survive the trip to Google.
  const { pathname, search } = useLocation();
  // After a success the browser is already on its way to Google.
  const isLeaving = signIn.isPending || signIn.isSuccess;
  return (
    <section className={classNames(CARD, 'grid justify-items-start gap-4 p-5 md:p-8')}>
      {isPushEnabled() && <p>{text.alerts.benefit}</p>}
      <p className="text-text-secondary">
        {text.signInText}{' '}
        <Link to="/privacy" className={TEXT_LINK}>
          {text.privacyLink}
        </Link>
      </p>
      <p className="text-text-secondary">
        {text.termsBefore}
        <Link to="/terms" className={TEXT_LINK}>
          {text.termsLink}
        </Link>
        {text.termsAfter}
      </p>
      <Button disabled={isLeaving} onClick={() => signIn.mutate(pathname + search)}>
        {text.signIn}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {!isLeaving && (signIn.isError || signInFailed) && text.signInFailed}
      </p>
    </section>
  );
}

function StatusNotice({ access }: Pick<SignedIn, 'access'>): ReactElement | null {
  const text = usePageT().account;
  const language = useLanguage();
  if (access.status === 'banned') {
    return <Notice icon="cloud" title={text.bannedTitle} text={text.inactiveText} />;
  }
  const until = access.suspended_until ? new Date(access.suspended_until) : null;
  if (!until || until <= new Date()) return null;
  const date = until.toLocaleString(language, { dateStyle: 'long', timeStyle: 'short' });
  return <Notice icon="cloud" title={text.suspendedTitle(date)} text={text.inactiveText} />;
}

interface RequestsBadgeProps {
  count: number;
}

/** The number of friend requests, read out in words. */
function RequestsBadge({ count }: RequestsBadgeProps): ReactElement | null {
  const text = usePageT().friends;
  if (count === 0) return null;
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-medium text-on-primary">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">, {text.requestsCount(count)}</span>
    </span>
  );
}

function useSections(me: string) {
  const text = usePageT().account;
  const { data } = useConnections(me);
  const requests = data?.filter(person => person.relation === 'request_received').length ?? 0;
  return [
    { to: ACCOUNT_PATH, label: text.profileTitle, icon: 'user', badge: 0 },
    { to: FRIENDS_PATH, label: text.friendsTitle, icon: 'users', badge: requests },
    ...(isForumEnabled()
      ? [{ to: FORUM_PATH, label: text.forumTitle, icon: 'chat', badge: 0 } as const]
      : []),
    { to: SETTINGS_PATH, label: text.settings.title, icon: 'settings', badge: 0 }
  ] as const;
}

/** Desktop: the sections, then the signed-in person with "Sign out" at the bottom. */
interface AccountSidebarProps {
  account: SignedIn;
}

/** Avatar, name and "Sign out" — in the desktop sidebar and atop the page on phones. */
interface AccountIdentityProps {
  account: SignedIn;
  className?: string;
}

function AccountIdentity({ account, className }: AccountIdentityProps): ReactElement {
  const name = account.profile.display_name ?? account.profile.username ?? account.email;
  return (
    <div className={classNames('flex items-center gap-3', className)}>
      <Avatar value={account.profile.avatar} name={name} />
      <p className="grid min-w-0 flex-1 text-sm">
        <span className="truncate font-medium">{name}</span>
        {account.profile.username && (
          <span className="truncate text-text-secondary">@{account.profile.username}</span>
        )}
      </p>
      <SignOutButton />
    </div>
  );
}

function AccountSidebar({ account }: AccountSidebarProps): ReactElement {
  const text = usePageT().account;
  const sections = useSections(account.id);
  return (
    <div className="flex flex-col justify-between gap-8 border-border lg:sticky lg:top-6 lg:min-h-120 lg:self-start lg:border-r lg:pr-6">
      <nav aria-label={text.sections}>
        <ul className="grid gap-1">
          {sections.map(section => (
            <li key={section.to}>
              <NavLink
                to={section.to}
                // A conversation is still the forum; the profile is not every account page.
                end={section.to !== FORUM_PATH}
                className={classNames(
                  'flex min-h-11 items-center justify-between gap-3 rounded-md px-3 text-text-secondary transition-colors hover:bg-sunken hover:text-text aria-[current=page]:bg-sunken aria-[current=page]:font-medium aria-[current=page]:text-text',
                  FOCUS_RING
                )}>
                {section.label}
                <RequestsBadge count={section.badge} />
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <AccountIdentity account={account} className="border-t border-border pt-4" />
    </div>
  );
}

/** Phones and tablets: the sections as tabs at the bottom of the screen. */
interface AccountTabBarProps {
  me: string;
}

function AccountTabBar({ me }: AccountTabBarProps): ReactElement {
  const text = usePageT().account;
  const sections = useSections(me);
  return (
    <nav
      aria-label={text.sections}
      // The layout makes room for it under the footer.
      data-tab-bar
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] font-sans">
      <ul className="mx-auto flex max-w-120">
        {sections.map(section => (
          // As wide as its word needs: "Налаштування" doesn't fit a quarter of 320 px.
          <li key={section.to} className="flex-auto">
            <NavLink
              to={section.to}
              // A conversation is still the forum; the profile is not every account page.
              end={section.to !== FORUM_PATH}
              className={classNames(
                'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs text-text-secondary aria-[current=page]:font-medium aria-[current=page]:text-text',
                FOCUS_RING
              )}>
              <Icon name={section.icon} />
              <span className="flex items-center gap-1">
                {section.label}
                <RequestsBadge count={section.badge} />
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

interface AccountFrameProps {
  title: string;
  lead: string;
  /** Room for two columns of cards, as on the friends page. */
  wide?: boolean;
  /** Instead of the title, the text under it and the person's own name on phones. */
  header?: ReactNode;
  children: (account: SignedIn) => ReactNode;
}

/** The frame of the account pages: they all need a signed-in person, and offer to sign in. */
export function AccountFrame({
  title,
  lead,
  wide,
  header,
  children
}: AccountFrameProps): ReactElement {
  const text = usePageT().account;
  const { data: account, isPending, isError, refetch } = useAccount();
  const isWide = useMediaQuery(WIDE_QUERY);

  if (account?.signedIn) {
    return (
      <div className="grid grid-cols-1 gap-8 pt-6 pb-12 md:pt-12 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12 lg:pb-16">
        {/* One of them, so that there is one section menu and one "Sign out". */}
        {isWide && <AccountSidebar account={account} />}
        <div className={classNames('grid content-start gap-6', !wide && 'max-w-170')}>
          {!isWide && header === undefined && (
            <AccountIdentity
              account={account}
              className="rounded-lg border border-border bg-card p-3"
            />
          )}
          {header ?? (
            <div className="grid gap-3">
              <h1 className="text-2xl wrap-break-word hyphens-auto">{title}</h1>
              <p className="text-pretty text-text-secondary">{lead}</p>
            </div>
          )}
          <StatusNotice access={account.access} />
          {children(account)}
        </div>
        {!isWide && <AccountTabBar me={account.id} />}
      </div>
    );
  }

  return (
    <TextPage title={title} lead={lead}>
      {account && <SignIn signInFailed={account.signInFailed} />}
      {isPending && (
        <p role="status" className="text-text-muted">
          {text.loading}
        </p>
      )}
      {isError && !account && <ErrorState message={text.failed} onRetry={() => void refetch()} />}
    </TextPage>
  );
}
