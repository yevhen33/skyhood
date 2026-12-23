import {
  changeConnection,
  inviteLink,
  loadConnections,
  reportPerson,
  searchPeople,
  type PeopleAction
} from './people';
import { getSupabase } from './supabase';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

// The smaller id first, as friendships store them.
const ME = 'bbbb';
const ANN = 'aaaa';

function mockClient(answer: unknown = { data: null, error: null, status: 200 }) {
  const calls: unknown[] = [];
  const query = (table: string, method: string) => ({
    match: async (filter: unknown) => {
      calls.push([table, method, filter]);
      return answer;
    }
  });
  vi.mocked(getSupabase).mockResolvedValue({
    rpc: async (...args: unknown[]) => {
      calls.push(args);
      return answer;
    },
    from: (table: string) => ({
      delete: () => query(table, 'delete'),
      insert: async (row: unknown) => {
        calls.push([table, 'insert', row]);
        return answer;
      }
    })
  } as unknown as Awaited<ReturnType<typeof getSupabase>>);
  return calls;
}

describe('people', () => {
  it('searches and loads connections', async () => {
    const person = { id: ANN, username: 'ann', display_name: null, avatar: 'shy-sky' };
    const calls = mockClient({ data: [person], error: null, status: 200 });
    expect(await searchPeople('ann')).toEqual([person]);
    mockClient({ data: [{ ...person, relation: 'friend' }], error: null, status: 200 });
    expect(await loadConnections()).toEqual([{ ...person, relation: 'friend' }]);
    expect(calls).toEqual([
      ['count_search', { query: 'ann' }],
      ['search_people', { query: 'ann' }]
    ]);
  });

  it('searches in a database that does not count separately yet', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: { message: 'no function' }, status: 404 })
      .mockResolvedValueOnce({ data: [], error: null, status: 200 });
    vi.mocked(getSupabase).mockResolvedValue({ rpc } as unknown as Awaited<
      ReturnType<typeof getSupabase>
    >);
    expect(await searchPeople('ann')).toEqual([]);
  });

  it('does not search past the limit', async () => {
    const calls = mockClient({ data: null, error: { message: 'too_many_requests' }, status: 429 });
    await expect(searchPeople('ann')).rejects.toMatchObject({ code: 'tooMany' });
    expect(calls).toHaveLength(1);
  });

  it.each<[PeopleAction, unknown[]]>([
    ['ask', ['send_friend_request', { person: ANN }]],
    ['accept', ['accept_friend_request', { person: ANN }]],
    ['block', ['block_person', { person: ANN }]],
    ['decline', ['friend_requests', 'delete', { from_user: ANN, to_user: ME }]],
    ['cancel', ['friend_requests', 'delete', { from_user: ME, to_user: ANN }]],
    ['unfriend', ['friendships', 'delete', { user_a: ANN, user_b: ME }]],
    ['hide', ['profile_hidden_from', 'insert', { owner_id: ME, hidden_from_id: ANN }]],
    ['unhide', ['profile_hidden_from', 'delete', { owner_id: ME, hidden_from_id: ANN }]],
    ['unblock', ['blocks', 'delete', { blocker_id: ME, blocked_id: ANN }]]
  ])('%s', async (action, call) => {
    const calls = mockClient();
    await changeConnection(action, ME, ANN);
    expect(calls).toEqual([call]);
  });

  it.each([
    ['person_not_found', 404, 'notFound'],
    ['too_many_requests', 429, 'tooMany'],
    ['username_required', 409, 'usernameRequired'],
    ['account_not_active', 403, 'notActive'],
    ['toString', 500, 'failed']
  ])('turns %s into a code', async (message, status, code) => {
    mockClient({ data: null, error: { message }, status });
    await expect(changeConnection('ask', ME, ANN)).rejects.toMatchObject({ code, status });
  });
});

describe('refusals that come as an answer', () => {
  it.each([
    ['person_not_found', 'notFound'],
    ['username_required', 'usernameRequired']
  ])('request: %s', async (data, code) => {
    mockClient({ data, error: null, status: 200 });
    await expect(changeConnection('ask', ME, ANN)).rejects.toMatchObject({ code, status: 409 });
  });

  it.each([
    ['person_not_found', 'notFound'],
    ['invalid_report', 'failed']
  ])('report: %s', async (data, code) => {
    mockClient({ data, error: null, status: 200 });
    await expect(reportPerson(ANN, 'spam', '')).rejects.toMatchObject({ code });
  });

  it.each(['requested', 'friends'])('%s is a success', async data => {
    mockClient({ data, error: null, status: 200 });
    await expect(changeConnection('ask', ME, ANN)).resolves.toBeUndefined();
  });
});

describe('invites and reports', () => {
  it('builds the invite link', () => {
    expect(inviteLink('ann_1')).toBe(`${window.location.origin}/account/friends?add=ann_1`);
  });

  it('sends a report', async () => {
    const calls = mockClient();
    await reportPerson(ANN, 'spam', 'links');
    expect(calls).toEqual([['report_person', { person: ANN, reason: 'spam', details: 'links' }]]);
  });
});
