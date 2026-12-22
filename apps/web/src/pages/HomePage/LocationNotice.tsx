import { useId, useState, type ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, buttonClassName } from '@skyhood/ui';
import { Notice } from '../../components/Notice/Notice';
import type { CurrentPlace, FallbackReason } from '../../hooks/queries';
import { useT } from '../../i18n';
import { detectBrowserKind } from '../../lib/browserKind';

interface LocationNoticeProps {
  reason: FallbackReason;
  source: CurrentPlace['fallbackSource'];
  city: string;
  /** The browser refuses without asking: only its settings can change that. */
  isBlocked: boolean;
  isLocating: boolean;
  onLocate: () => void;
}

/** Says whose weather this is, and how to get one's own. */
export function LocationNotice({
  reason,
  source,
  city,
  isBlocked,
  isLocating,
  onLocate
}: LocationNoticeProps): ReactElement {
  const t = useT();
  const helpId = useId();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isFirstTime = reason === 'notAsked';
  const canAsk = reason !== 'unsupported' && !isBlocked;
  const help = t.home.locationHelp;

  return (
    <Notice
      icon="location"
      title={isFirstTime ? t.home.chosenBy[source ?? 'default'](city) : t.geolocation[reason]}
      text={isFirstTime ? t.home.whyLocation : t.home.fallback(city)}
      action={
        <div className="flex flex-wrap gap-2">
          {canAsk && (
            // Not `disabled` while waiting: that would drop the keyboard focus.
            <Button
              variant={isFirstTime ? 'primary' : 'secondary'}
              aria-disabled={isLocating}
              onClick={onLocate}>
              {isLocating
                ? t.home.locating
                : isFirstTime
                  ? t.home.findMyLocation
                  : t.common.tryAgain}
            </Button>
          )}
          {reason === 'denied' && (
            <Button
              variant="secondary"
              aria-expanded={isHelpOpen}
              aria-controls={helpId}
              onClick={() => setIsHelpOpen(isOpen => !isOpen)}>
              {help.open}
            </Button>
          )}
          <Link to="/search" className={buttonClassName('secondary')}>
            {t.home.searchForCity}
          </Link>
        </div>
      }
      details={
        reason === 'denied' && (
          <div id={helpId} hidden={!isHelpOpen}>
            <ol className="grid list-decimal gap-1 pl-5 text-sm text-text-secondary">
              <li>{help.browser[detectBrowserKind()]}</li>
              <li>{help.device}</li>
              <li>{help.after}</li>
            </ol>
          </div>
        )
      }
    />
  );
}
