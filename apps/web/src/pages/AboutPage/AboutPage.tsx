import type { ReactElement } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import { IdeaForm } from '../../components/IdeaForm/IdeaForm';
import { TextPage } from '../../components/TextPage/TextPage';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { PageMessages } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { isAccountsEnabled } from '../../lib/accounts';
import { isMonitoringEnabled } from '../../lib/monitoring';

const FEATURES = ['result', 'security', 'tool'] as const;

/** Says only what is true for this build: accounts and error reports are optional. */
function securityText(texts: PageMessages['about']['features']['security']): string {
  if (isAccountsEnabled()) return texts.textWithAccounts;
  return isMonitoringEnabled() ? texts.textWithMonitoring : texts.text;
}

export default function AboutPage(): ReactElement {
  const text = usePageT().about;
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

      <IdeaForm />
    </TextPage>
  );
}
