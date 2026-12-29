import type { ReactElement } from 'react';
import { classNames } from '@skyhood/ui';
import type { ContentKind } from '../../api/forum';
import { Icon } from '../../components/Icon/Icon';
import { useHeart } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { actionClassName } from './actionClass';
import { useSignInPrompt } from './signInPrompt';

interface HeartButtonProps {
  kind: ContentKind;
  content: { id: string; hearts: number; hearted: boolean };
}

export function HeartButton({ kind, content }: HeartButtonProps): ReactElement {
  const text = usePageT().forum;
  const heart = useHeart(kind, content.id);
  const askToSignIn = useSignInPrompt();
  return (
    <button
      type="button"
      aria-pressed={content.hearted}
      aria-label={text.hearts(content.hearts)}
      title={text.like}
      // Not `disabled`: the button would lose the focus after every click.
      aria-disabled={heart.isPending}
      onClick={() => {
        if (askToSignIn) askToSignIn();
        else if (!heart.isPending) heart.mutate(!content.hearted);
      }}
      className={classNames('-ml-3', actionClassName(content.hearted))}>
      <Icon name="heart" size={20} fill={content.hearted ? 'currentColor' : 'none'} />
      {content.hearts > 0 && content.hearts}
    </button>
  );
}
