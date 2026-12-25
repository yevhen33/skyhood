import { loadNewsletterConsent, saveNewsletterConsent } from './newsletter';
import { getSupabase } from './supabase';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

interface Answer {
  data?: unknown;
  error: { code?: string } | null;
  status: number;
}

function mockClient(answer: Answer) {
  const insert = vi.fn(async (_row: unknown) => answer);
  const eq = vi.fn((_column: string, _value: string) =>
    Object.assign(Promise.resolve(answer), { maybeSingle: async () => answer })
  );
  const from = () => ({ select: () => ({ eq }), insert, delete: () => ({ eq }) });
  vi.mocked(getSupabase).mockResolvedValue({ from } as unknown as Awaited<
    ReturnType<typeof getSupabase>
  >);
  return { insert, eq };
}

describe('consent to news', () => {
  it('is there only with a row', async () => {
    mockClient({ data: null, error: null, status: 200 });
    expect(await loadNewsletterConsent('user-1')).toBe(false);
    mockClient({ data: { user_id: 'user-1' }, error: null, status: 200 });
    expect(await loadNewsletterConsent('user-1')).toBe(true);
    mockClient({ data: null, error: {}, status: 500 });
    await expect(loadNewsletterConsent('user-1')).rejects.toMatchObject({ status: 500 });
  });

  it('is given with the language and withdrawn by its owner', async () => {
    const { insert, eq } = mockClient({ error: null, status: 201 });
    await saveNewsletterConsent('user-1', true, 'uk');
    expect(insert).toHaveBeenCalledWith({ language: 'uk' });
    await saveNewsletterConsent('user-1', false, 'uk');
    expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('counts as given when another device was first, and reports other failures', async () => {
    mockClient({ error: { code: '23505' }, status: 409 });
    await expect(saveNewsletterConsent('user-1', true, 'en')).resolves.toBeUndefined();
    mockClient({ error: { code: '42501' }, status: 403 });
    await expect(saveNewsletterConsent('user-1', true, 'en')).rejects.toMatchObject({
      status: 403
    });
  });
});
