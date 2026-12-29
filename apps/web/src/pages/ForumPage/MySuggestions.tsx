import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, Card, classNames, TEXT_LINK } from '@skyhood/ui';
import { sectionPath } from '../../config/forumPaths';
import { useDeleteSuggestion, useSuggestions } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { peopleErrorText } from '../FriendsPage/peopleErrorText';

const STATUS_CLASS = {
  waiting: 'text-warning',
  opened: 'text-good',
  declined: 'text-text-muted'
} as const;

interface MySuggestionsProps {
  me: string;
}

/** The sections this person has suggested, with the answers of the admins. */
export function MySuggestions({ me }: MySuggestionsProps): ReactElement | null {
  const t = usePageT();
  const text = t.forum.suggest;
  const { data: suggestions } = useSuggestions(me);
  const remove = useDeleteSuggestion();
  if (!suggestions || suggestions.length === 0) return null;
  return (
    <Card title={text.mine}>
      <ul className="mt-2 grid divide-y divide-border">
        {suggestions.map(({ id, name, description, status, answer, section }) => {
          const action = text.remove[status === 'waiting' ? 'waiting' : 'decided'];
          return (
            <li key={id} className="grid gap-1 py-3">
              <p className="flex flex-wrap items-center justify-between gap-x-4">
                <span className="font-medium wrap-anywhere">
                  {section === null ? (
                    name
                  ) : (
                    <Link to={sectionPath(section)} className={TEXT_LINK}>
                      {name}
                    </Link>
                  )}
                </span>
                <span className={classNames('text-sm font-medium', STATUS_CLASS[status])}>
                  {text.status[status]}
                </span>
              </p>
              <p className="text-sm wrap-anywhere whitespace-pre-line text-text-secondary">
                {answer ?? description}
              </p>
              <Button
                variant="text"
                className="-ml-3 justify-self-start"
                aria-label={text.removeLabel(action, name)}
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}>
                {action}
              </Button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {remove.isError && peopleErrorText(remove.error, t)}
      </p>
    </Card>
  );
}
