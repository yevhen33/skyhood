import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { TEXT_LINK } from '@skyhood/ui';
import { TextPage, TextSection } from '../../components/TextPage/TextPage';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import { isAccountsEnabled, isForumEnabled } from '../../lib/accounts';

function Paragraphs({ texts }: { texts: readonly string[] }): ReactElement {
  return (
    <>
      {texts.map(text => (
        <p key={text}>{text}</p>
      ))}
    </>
  );
}

export default function TermsPage(): ReactElement {
  const text = usePageT().terms;
  usePageMeta(text.meta.title, text.meta.description);
  // The parts about people only apply where people can sign in.
  const hasAccounts = isAccountsEnabled();
  return (
    <TextPage title={text.title} lead={text.lead}>
      <div>
        <p className="pb-6 text-sm text-text-muted md:pb-8">{text.updated}</p>
        <TextSection title={text.serviceTitle}>
          <Paragraphs texts={text.service} />
        </TextSection>
        <TextSection title={text.warningsTitle}>
          <Paragraphs texts={text.warnings} />
        </TextSection>
        {hasAccounts && (
          <>
            <TextSection title={text.accountsTitle}>
              <Paragraphs texts={text.accounts} />
            </TextSection>
            <TextSection title={text.rulesTitle}>
              <p>{text.rulesIntro}</p>
              <ul className="grid list-disc gap-1 pl-5">
                {text.rules.map(rule => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </TextSection>
            <TextSection title={text.moderationTitle}>
              {isForumEnabled() && <p>{text.forum}</p>}
              <Paragraphs texts={text.moderation} />
            </TextSection>
            <TextSection title={text.leavingTitle}>
              <Paragraphs texts={text.leaving} />
            </TextSection>
          </>
        )}
        <TextSection title={text.changesTitle}>
          <p>
            {text.changes}
            {hasAccounts && ` ${text.changesAccounts}`}
          </p>
        </TextSection>
        <TextSection title={text.contactTitle}>
          <p>
            {text.contactBefore}
            <Link to="/about#feedback" className={TEXT_LINK}>
              {text.contactLink}
            </Link>
            {text.contactAfter}
          </p>
        </TextSection>
      </div>
    </TextPage>
  );
}
