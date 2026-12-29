import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { CARD, classNames, TEXT_LINK } from '@skyhood/ui';
import { Disclosure } from '../../components/Disclosure/Disclosure';
import { FeedbackForm } from '../../components/FeedbackForm/FeedbackForm';
import { IdeaForm } from '../../components/IdeaForm/IdeaForm';
import { ProjectLinks } from '../../components/ProjectLinks/ProjectLinks';
import { TextPage } from '../../components/TextPage/TextPage';
import { faqItems } from '../../config/faq';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { PageMessages } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { hasAccountEntry, isAccountsEnabled } from '../../lib/accounts';
import { isMonitoringEnabled } from '../../lib/monitoring';

const FEATURES = ['result', 'security', 'tool'] as const;

/** Says only what is true for this build: accounts and error reports are optional. */
function securityText(texts: PageMessages['about']['features']['security']): string {
  if (isAccountsEnabled()) return texts.textWithAccounts;
  return isMonitoringEnabled() ? texts.textWithMonitoring : texts.text;
}

export default function AboutPage(): ReactElement {
  const t = usePageT();
  const text = t.about;
  usePageMeta(text.meta.title, text.meta.description);

  return (
    <TextPage title={text.title} lead={text.lead}>
      <ul
        className={classNames(
          CARD,
          'grid divide-y divide-border lg:grid-cols-3 lg:divide-x lg:divide-y-0'
        )}>
        {FEATURES.map(feature => (
          <li key={feature} className="grid content-start gap-2 p-5 md:p-8">
            <h2 className="text-lg font-medium">{text.features[feature].title}</h2>
            <p className="text-sm text-text-secondary">
              {feature === 'security'
                ? securityText(text.features.security)
                : text.features[feature].text}
            </p>
          </li>
        ))}
      </ul>

      {hasAccountEntry() && (
        <ul
          className={classNames(
            CARD,
            'grid divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0'
          )}>
          <li className="grid content-start justify-items-start gap-2 p-5 md:p-8">
            <h2 className="text-lg font-medium">{text.account.title}</h2>
            <p className="text-sm text-text-secondary">{text.account.text}</p>
            <Link to="/account" className={classNames('text-sm', TEXT_LINK)}>
              {text.account.link}
            </Link>
          </li>
          <li className="grid content-start gap-2 p-5 md:p-8">
            <h2 className="text-lg font-medium">{text.chat.title}</h2>
            <p className="text-sm text-text-secondary">{text.chat.text}</p>
          </li>
        </ul>
      )}

      <section
        aria-labelledby="faq-title"
        className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-12">
        <h2 id="faq-title" className="text-xl">
          {text.faq.title}
        </h2>
        <div className="grid content-start gap-4 lg:col-span-2">
          {faqItems(text.faq, hasAccountEntry()).map(({ id, question, answer }) => (
            <Disclosure key={id} id={id} title={question} titleId={`${id}-title`}>
              <p className="text-text-secondary">{answer}</p>
            </Disclosure>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="contact-title"
        className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-12">
        <div className="grid content-start gap-4">
          <div className="grid gap-2">
            <h2 id="contact-title" className="text-xl">
              {text.contactTitle}
            </h2>
            <p className="text-sm text-pretty text-text-secondary">{text.contactLead}</p>
          </div>
          <ProjectLinks />
        </div>
        <div className="grid content-start gap-4 lg:col-span-2">
          <Disclosure id="feedback" title={t.forms.feedback.title} titleId="feedback-title">
            <FeedbackForm labelledBy="feedback-title" />
          </Disclosure>
          <Disclosure id="idea" title={t.forms.idea.title} titleId="idea-title">
            <IdeaForm labelledBy="idea-title" />
          </Disclosure>
        </div>
      </section>
    </TextPage>
  );
}
