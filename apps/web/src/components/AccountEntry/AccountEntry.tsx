import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { buttonClassName } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';
import { useEntry } from './useEntry';

/** The way to the account in the header. Phones have it in the tab bar. */
export function AccountButton(): ReactElement {
  const t = useT().accountEntry;
  const { profile, loader } = useEntry();
  const label = profile ? t.open(profile.name) : profile === null ? t.signIn : t.title;
  return (
    <>
      <Link
        to="/account"
        aria-label={profile?.label ?? label}
        title={label}
        className={buttonClassName('secondary', 'size-10 shrink-0 px-0!')}
        onPointerEnter={() => prefetchRoute('/account')}
        onFocus={() => prefetchRoute('/account')}>
        {profile?.picture ?? <Icon name="user" size={18} />}
      </Link>
      {loader}
    </>
  );
}
