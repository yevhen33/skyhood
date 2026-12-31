import { useState, type ReactElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import * as z from 'zod/mini';
import {
  Avatar,
  Button,
  CARD,
  Checkbox,
  classNames,
  RadioPills,
  TextArea,
  TextField
} from '@skyhood/ui';
import type { ForumPlace } from '../../api/forum';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { FORUM_PATH, NEWS_PARAM, threadPath } from '../../config/forumPaths';
import { useAddThread, useEditThread, useSections, useThread } from '../../hooks/useForum';
import { useNews } from '../../hooks/useNews';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useConnections } from '../../hooks/usePeople';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import {
  AUDIENCES,
  MAX_INVITED,
  MAX_THREAD_LENGTH,
  TITLE_LENGTH,
  sectionName,
  type ForumThread
} from '../../lib/forumSchema';
import { sortPeople } from '../../lib/peopleList';
import { personName } from '../../lib/peopleSchema';
import { isGone, isNotActive, peopleErrorText } from '../FriendsPage/peopleErrorText';
import { BackLink } from './BackLink';
import { CityField } from './CityField';
import { SuggestSection } from './SuggestSection';
import { UsernameNotice } from './UsernameNotice';

const formSchema = z
  .object({
    title: z
      .string()
      .check(
        z.trim(),
        z.minLength(TITLE_LENGTH.min, 'titleShort'),
        z.maxLength(TITLE_LENGTH.max, 'tooLong')
      ),
    body: z
      .string()
      .check(z.trim(), z.minLength(1, 'bodyEmpty'), z.maxLength(MAX_THREAD_LENGTH, 'tooLong')),
    topic: z.string('topicRequired').check(z.minLength(1, 'topicRequired')),
    audience: z.enum(AUDIENCES),
    invited: z.array(z.string()),
    place: z.custom<ForumPlace | null>()
  })
  .check(
    z.refine(({ audience, invited }) => audience !== 'invited' || invited.length > 0, {
      path: ['invited'],
      error: 'invitedEmpty'
    }),
    z.refine(({ audience, invited }) => audience !== 'invited' || invited.length <= MAX_INVITED, {
      path: ['invited'],
      error: 'invitedMany'
    })
  );

type FormInput = z.input<typeof formSchema>;
type FormValues = z.output<typeof formSchema>;

function placeOf(thread: ForumThread): ForumPlace | null {
  if (
    thread.place_id === null ||
    thread.place_name === null ||
    thread.place_latitude === null ||
    thread.place_longitude === null
  )
    return null;
  return {
    id: thread.place_id,
    name: thread.place_name,
    region: thread.place_region ?? undefined,
    country: thread.place_country ?? undefined,
    timezone: thread.place_timezone ?? undefined,
    latitude: thread.place_latitude,
    longitude: thread.place_longitude
  };
}

const NOBODY_ONLINE: ReadonlySet<string> = new Set();

interface ThreadStart {
  title: string;
  body: string;
  topic?: string;
}

interface ThreadFormProps {
  me: string;
  /** What a new conversation begins with. */
  start?: ThreadStart;
  /** The conversation to change; unset for a new one. */
  thread?: ForumThread;
}

function ThreadForm({ me, start, thread }: ThreadFormProps): ReactElement {
  const t = usePageT();
  const text = t.forum;
  const errorTexts = text.errors;
  const language = useLanguage();
  const navigate = useNavigate();
  const add = useAddThread();
  const edit = useEditThread(thread?.id ?? '');
  const save = thread ? edit : add;
  const sections = useSections();
  const connections = useConnections(me);
  const friends = sortPeople(
    (connections.data ?? []).filter(person => person.relation === 'friend'),
    NOBODY_ONLINE,
    language
  );
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors }
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: (thread ?? start)?.title ?? '',
      body: (thread ?? start)?.body ?? '',
      topic: (thread ?? start)?.topic,
      audience: 'everyone',
      invited: [],
      place: thread ? placeOf(thread) : null
    }
  });
  const [place, audience] = useWatch({ control, name: ['place', 'audience'] });
  const errorText = (key: string | undefined) =>
    key && Object.hasOwn(errorTexts, key) ? errorTexts[key as keyof typeof errorTexts] : undefined;

  return (
    <form
      noValidate
      className={classNames(CARD, 'grid max-w-170 gap-6 p-4 md:p-6')}
      onSubmit={handleSubmit(({ audience, invited, ...values }) => {
        if (thread) {
          edit.mutate(values, {
            onSuccess: () => void navigate(threadPath(thread.id), { replace: true })
          });
          return;
        }
        add.mutate(
          { ...values, audience, invited: audience === 'invited' ? invited : [] },
          { onSuccess: id => void navigate(threadPath(id), { replace: true }) }
        );
      })}>
      <TextField
        label={text.fields.title}
        maxLength={TITLE_LENGTH.max}
        autoComplete="off"
        error={errorText(errors.title?.message)}
        {...register('title')}
      />
      <TextArea
        label={text.fields.body}
        rows={6}
        maxLength={MAX_THREAD_LENGTH}
        error={errorText(errors.body?.message)}
        {...register('body')}
      />
      <div className="grid gap-1">
        <RadioPills
          label={text.fields.topic}
          options={(sections.data ?? [])
            .filter(({ slug, closed }) => !closed || slug === thread?.topic)
            .map(section => ({ value: section.slug, label: sectionName(section, language) }))}
          error={errorText(errors.topic?.message)}
          inputProps={register('topic')}
        />
        {sections.isError && !sections.data && (
          <ErrorState
            message={peopleErrorText(sections.error, t)}
            onRetry={() => void sections.refetch()}
          />
        )}
        <SuggestSection />
      </div>
      <CityField value={place} onChange={next => setValue('place', next)} />
      {!thread && (
        <RadioPills
          label={text.fields.audience}
          options={AUDIENCES.map(value => ({ value, label: text.audiences[value] }))}
          inputProps={register('audience')}
        />
      )}
      {!thread && audience === 'invited' && (
        <div role="group" aria-label={text.audiences.invited} className="grid gap-6 pt-1">
          {friends.map(person => (
            <Checkbox
              key={person.id}
              value={person.id}
              label={
                <span className="-my-1 flex items-center gap-3 wrap-anywhere">
                  <Avatar value={person.avatar} name={personName(person)} size="sm" />
                  {personName(person)}
                </span>
              }
              {...register('invited')}
            />
          ))}
          {connections.isPending && (
            <p role="status" className="text-sm text-text-muted">
              {t.friends.loading}
            </p>
          )}
          {connections.isError && !connections.data && (
            <ErrorState
              message={peopleErrorText(connections.error, t)}
              onRetry={() => void connections.refetch()}
            />
          )}
          {connections.isSuccess && friends.length === 0 && (
            <p className="text-sm text-text-secondary">{text.noFriends}</p>
          )}
          {errors.invited && (
            <p role="alert" className="text-xs text-danger">
              {errorText(errors.invited.message)}
            </p>
          )}
        </div>
      )}
      {(thread?.audience ?? audience) === 'everyone' && (
        <p className="text-sm text-text-secondary">{text.publicThread}</p>
      )}
      <Button type="submit" className="justify-self-start" disabled={save.isPending}>
        {thread ? text.save : text.publish}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {save.isError && peopleErrorText(save.error, t)}
      </p>
    </form>
  );
}

interface NewsThreadProps {
  me: string;
  postId: string;
}

/** A new conversation about news. If the news is gone or doesn't load, the form is empty. */
function NewsThread({ me, postId }: NewsThreadProps): ReactElement {
  const text = usePageT().forum;
  const language = useLanguage();
  const news = useNews();
  const sections = useSections();
  // Once: when the data loads again, the form must stay, with what the person has written.
  const [start, setStart] = useState<ThreadStart | 'none'>();
  if (start) return <ThreadForm me={me} start={start === 'none' ? undefined : start} />;

  const post = news.data?.posts?.find(({ id }) => String(id) === postId);
  // The browser may still have the list from yesterday, without this news.
  const isReady = !sections.isLoading && (post !== undefined || !news.isFetching);
  if (isReady) {
    // The forum may have a section with the same address, such as "travel".
    const section = sections.data?.find(({ slug, closed }) => slug === post?.section && !closed);
    setStart(
      post
        ? {
            title: post.titles[language],
            // The person's own words go above the link.
            body: post.url ? `\n\n${post.url}` : '',
            topic: section?.slug
          }
        : 'none'
    );
  }
  return (
    <p role="status" className="text-text-muted">
      {text.loading}
    </p>
  );
}

function EditThread({ me, id }: { me: string; id: string }): ReactElement | null {
  const t = usePageT();
  const { data: thread, error, dataUpdatedAt, refetch } = useThread(id);
  const [openedAt] = useState(Date.now);
  // A copy from before may be older than what was written on another device, and would replace it.
  const isFresh = dataUpdatedAt >= openedAt;
  if (!isFresh && !error) {
    return (
      <p role="status" className="text-text-muted">
        {t.forum.loading}
      </p>
    );
  }
  if (isFresh && thread?.mine && !thread.hidden) return <ThreadForm me={me} thread={thread} />;
  if (isNotActive(error)) return null;
  return (isFresh && thread) || isGone(error) ? (
    <ErrorState title={t.forum.goneTitle} message={t.forum.goneText} />
  ) : (
    <ErrorState
      message={error ? peopleErrorText(error, t) : t.account.failed}
      onRetry={() => void refetch()}
    />
  );
}

export default function ThreadFormPage(): ReactElement {
  const text = usePageT().forum;
  const { id } = useParams();
  const [params] = useSearchParams();
  const postId = params.get(NEWS_PARAM);
  const title = id ? text.editThread : text.newThread;
  usePageMeta(title, text.meta.description, { noIndex: true });
  return (
    <AccountFrame
      title={title}
      lead={text.lead}
      wide
      header={
        <div className="grid gap-2">
          <BackLink
            to={id ? threadPath(id) : FORUM_PATH}
            label={id ? text.backToThread : text.title}
          />
          <h1 className="text-2xl">{title}</h1>
        </div>
      }>
      {account =>
        account.profile.username === null ? (
          <UsernameNotice />
        ) : id ? (
          <EditThread key={id} me={account.id} id={id} />
        ) : postId ? (
          <NewsThread key={account.id} me={account.id} postId={postId} />
        ) : (
          <ThreadForm key={account.id} me={account.id} />
        )
      }
    </AccountFrame>
  );
}
