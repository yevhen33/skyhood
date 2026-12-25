import { useId, type ReactElement } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import { useNewsletterConsent, useSaveNewsletterConsent } from '../../hooks/useNewsletter';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import { SwitchRow } from './SwitchRow';

interface NewsletterSettingsProps {
  me: string;
  /** While the account is restricted, the consent can only be withdrawn. */
  canAgree: boolean;
}

/** Consent to news by email (#336): off until the person turns it on, and saved at once. */
export function NewsletterSettings({ me, canAgree }: NewsletterSettingsProps): ReactElement | null {
  const text = usePageT().account;
  const titleId = useId();
  const consent = useNewsletterConsent(me);
  const save = useSaveNewsletterConsent(me);
  // Until it loads, the card waits: a wrong "off" would hide a consent.
  if (consent.data === undefined && !consent.isError) return null;
  const isAgreed = save.isPending ? save.variables : consent.data;

  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id={titleId} className="text-lg font-medium">
        {text.newsletter.title}
      </h2>
      {isAgreed === undefined ? (
        <p role="status" className="text-sm text-danger">
          {text.failed}
        </p>
      ) : (
        <ul>
          <SwitchRow
            title={text.newsletter.agree}
            hint={text.newsletter.hint}
            checked={isAgreed}
            disabled={!isAgreed && !canAgree}
            onChange={isOn => {
              if (save.isPending) return;
              save.mutate(isOn, {
                onError: error => reportError('Failed to save the consent to news', error)
              });
            }}
          />
        </ul>
      )}
      <p role="status" className="text-sm empty:sr-only">
        {save.isPending && text.saving}
        {save.isSuccess && text.saved}
        {save.isError && <span className="text-danger">{text.failed}</span>}
      </p>
    </section>
  );
}
