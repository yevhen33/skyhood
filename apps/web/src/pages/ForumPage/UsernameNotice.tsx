import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { buttonClassName } from '@skyhood/ui';
import { Notice } from '../../components/Notice/Notice';
import { usePageT } from '../../i18n/pages';

/** Others need something to call the author by. */
export function UsernameNotice(): ReactElement {
  const text = usePageT().forum.username;
  return (
    <Notice
      icon="user"
      title={text.title}
      text={text.text}
      action={
        <Link to="/account" className={buttonClassName('secondary')}>
          {text.link}
        </Link>
      }
    />
  );
}
