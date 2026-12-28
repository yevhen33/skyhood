import { useState, type ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, Dialog, TEXT_LINK } from '@skyhood/ui';
import { ACCOUNT_PATH } from '../../api/account';
import type { PeopleAction } from '../../api/people';
import { useOnlineFriends } from '../../hooks/usePresence';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useChangeConnection, useConnections } from '../../hooks/usePeople';
import { useMediaQuery, WIDE_QUERY } from '../../hooks/useMediaQuery';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { experimentsEnabled } from '../../lib/experiments';
import { sortPeople } from '../../lib/peopleList';
import { personName, type Connection, type Person, type Relation } from '../../lib/peopleSchema';
import { useChatStore } from '../../store/chatStore';
import { peopleErrorText } from './peopleErrorText';
import { PeopleList, type ActOn } from './PeopleList';
import { PeopleSearch } from './PeopleSearch';
import { ReportDialog } from './ReportDialog';

/** They end something that only the other person could bring back. */
type ConfirmedAction = Extract<PeopleAction, 'unfriend' | 'block'>;

const isConfirmed = (action: PeopleAction): action is ConfirmedAction =>
  action === 'unfriend' || action === 'block';

const NO_CONNECTIONS: Connection[] = [];

/** The lists below that offer to block or report. */
const REPORTABLE = new Set<Relation>(['request_received', 'friend', 'blocked']);

function Friends({ me }: { me: string }): ReactElement {
  const t = usePageT();
  const text = t.friends;
  const language = useLanguage();
  const isWide = useMediaQuery(WIDE_QUERY);
  const connections = useConnections(me);
  const change = useChangeConnection(me);
  const online = useOnlineFriends(me);
  const askToChat = useChatStore(state => state.ask);
  const endChatWith = useChatStore(state => state.endChatWith);
  const lastPartner = useChatStore(state => state.lastPartner);
  // The chat (#76) is still being built: offered only where the experiment flag is set.
  const canChat = experimentsEnabled();
  const [question, setQuestion] = useState<{ action: ConfirmedAction; person: Person }>();
  const [reported, setReported] = useState<Person>();

  const people = connections.data ?? NO_CONNECTIONS;
  const withRelation = (relation: Relation) => people.filter(p => p.relation === relation);
  const hiddenFrom = new Set(withRelation('hidden_from').map(person => person.id));
  const requests = withRelation('request_received');
  const friends = sortPeople(withRelation('friend'), online, language);
  const friendIds = new Set(friends.map(person => person.id));

  // Somebody from the last chat who isn't on a list with "Block" and "Report" any more.
  const isLost =
    lastPartner !== null &&
    !people.some(p => p.id === lastPartner.id && REPORTABLE.has(p.relation));

  const act: ActOn = (action, person) => {
    if (action === 'report') setReported(person);
    else if (action === 'write') void askToChat(person.id);
    else if (isConfirmed(action)) setQuestion({ action, person });
    else change.mutate({ action, person: person.id });
  };
  const list = { isBusy: change.isPending, onAct: act };

  return (
    <>
      {/* Always mounted, so that the change is announced. */}
      <div role="status" className="sr-only">
        {change.isSuccess && text.done}
      </div>
      {requests.length > 0 && (
        <div className="lg:col-start-1 lg:row-start-1">
          <PeopleList
            title={text.lists.request_received}
            people={requests}
            actionsFor={() => ['accept', 'decline']}
            menuFor={() => ['block', 'report']}
            {...list}
          />
        </div>
      )}
      {/* Before the friends: on a phone it would be far below a long list. */}
      <div className="lg:col-start-2" style={isWide ? { gridRow: '1 / span 2' } : undefined}>
        <PeopleSearch
          relationOf={id => people.find(p => p.id === id && p.relation !== 'hidden_from')?.relation}
          {...list}
        />
      </div>
      <div
        className="grid content-start gap-6 lg:col-start-1"
        style={isWide ? { gridRow: requests.length > 0 ? 2 : 1 } : undefined}>
        {connections.isPending && (
          <p role="status" className="text-text-muted">
            {text.loading}
          </p>
        )}
        {connections.isError && !connections.data && (
          <ErrorState message={t.account.failed} onRetry={() => void connections.refetch()} />
        )}
        {connections.data && (
          <>
            <PeopleList
              title={text.lists.friend}
              people={friends}
              emptyText={
                <>
                  {text.noFriends} {text.inviteBefore}
                  <Link to={ACCOUNT_PATH} className={TEXT_LINK}>
                    {text.inviteLink}
                  </Link>
                  .
                </>
              }
              onlineIds={online}
              hasSearch
              // "Message" starts a chat with a friend who is online (#76).
              actionsFor={person => (canChat && online.has(person.id) ? ['write'] : [])}
              menuFor={person => [
                hiddenFrom.has(person.id) ? 'unhide' : 'hide',
                'unfriend',
                'block',
                'report'
              ]}
              {...list}
            />
            <PeopleList
              title={text.lastChat}
              people={isLost ? [lastPartner] : []}
              actionsFor={() => []}
              menuFor={() => ['block', 'report']}
              {...list}
            />
            <PeopleList
              title={text.lists.request_sent}
              people={withRelation('request_sent')}
              actionsFor={() => ['cancel']}
              {...list}
            />
            <PeopleList
              title={text.lists.hidden_from}
              // Friends have the button in their own list.
              people={withRelation('hidden_from').filter(person => !friendIds.has(person.id))}
              actionsFor={() => ['unhide']}
              {...list}
            />
            <PeopleList
              title={text.lists.blocked}
              people={withRelation('blocked')}
              actionsFor={() => ['unblock']}
              menuFor={() => ['report']}
              {...list}
            />
          </>
        )}
      </div>

      {/* Stays in view: the button can be far down a long list. */}
      <div role="alert" className="sticky bottom-4">
        {change.isError && (
          <p className="rounded-md border border-danger bg-card p-4">
            {peopleErrorText(change.error, t)}
          </p>
        )}
      </div>

      <ReportDialog
        me={me}
        person={reported}
        isBlocked={withRelation('blocked').some(person => person.id === reported?.id)}
        onClose={() => setReported(undefined)}
      />

      <Dialog
        open={question !== undefined}
        onClose={() => setQuestion(undefined)}
        title={question ? text.questions[question.action].title(personName(question.person)) : ''}
        closeLabel={t.account.cancel}>
        {question && (
          <>
            <p className="text-text-secondary">{text.questions[question.action].text}</p>
            <Button
              onClick={() => {
                // At once, not after the answer: nothing more should arrive from them.
                if (question.action === 'block') endChatWith(question.person.id);
                change.mutate({ action: question.action, person: question.person.id });
                setQuestion(undefined);
              }}>
              {text.actions[question.action]}
            </Button>
          </>
        )}
      </Dialog>
    </>
  );
}

export default function FriendsPage(): ReactElement {
  const text = usePageT().friends;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });
  return (
    <AccountFrame title={text.title} lead={text.lead} wide>
      {account => (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          <Friends key={account.id} me={account.id} />
        </div>
      )}
    </AccountFrame>
  );
}
