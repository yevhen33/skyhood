import { useState, type ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, CARD, classNames, TEXT_LINK, TextField } from '@skyhood/ui';
import { ACCOUNT_PATH } from '../../api/account';
import { inviteLink } from '../../api/people';
import { useAccount } from '../../hooks/useAccount';
import { usePageT } from '../../i18n/pages';

type CopyState = 'idle' | 'copied' | 'failed';

/** The user's own link, which opens their profile in a friend's search. */
export function InviteLink(): ReactElement | null {
  const t = usePageT();
  const text = t.friends;
  const { data: account } = useAccount();
  const [copyState, setCopyState] = useState<CopyState>('idle');
  if (!account?.signedIn) return null;

  const username = account.profile.username;
  const link = username ? inviteLink(username) : null;

  const copy = () => {
    if (!link) return;
    // Not every browser allows it, for example without HTTPS.
    navigator.clipboard
      .writeText(link)
      .then(() => setCopyState('copied'))
      .catch(() => setCopyState('failed'));
  };

  return (
    <section
      aria-labelledby="invite-title"
      className={classNames(CARD, 'grid grid-cols-1 gap-4 p-5 md:p-8')}>
      <h2 id="invite-title" className="text-lg font-medium">
        {text.inviteTitle}
      </h2>
      {link ? (
        <>
          <TextField
            label={text.inviteLabel}
            value={link}
            readOnly
            onFocus={event => event.target.select()}
          />
          <Button variant="secondary" onClick={copy} className="sm:justify-self-start">
            {text.copy}
          </Button>
          <p role="status" className="text-sm text-text-secondary empty:sr-only">
            {copyState === 'copied' && text.copied}
            {copyState === 'failed' && text.copyFailed}
          </p>
        </>
      ) : (
        <p className="text-text-secondary">
          {text.inviteNeedsUsername}{' '}
          <Link to={ACCOUNT_PATH} className={TEXT_LINK}>
            {t.account.profileTitle}
          </Link>
        </p>
      )}
    </section>
  );
}
