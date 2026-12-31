import type { ReactElement, ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface RenderOptions {
  route?: string;
  /** Route pattern the element is mounted at, e.g. "/search/:id". */
  path?: string;
  /** One that already has data, as from an earlier visit. */
  queryClient?: QueryClient;
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } }
  });
}

export function renderWithProviders(
  ui: ReactElement,
  { route = '/', path, queryClient = createTestQueryClient() }: RenderOptions = {}
): RenderResult & { queryClient: QueryClient } {
  const wrap = (children: ReactNode) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  const content = path ? (
    <Routes>
      <Route path={path} element={ui} />
      <Route path="*" element={<p>Navigated away</p>} />
    </Routes>
  ) : (
    ui
  );
  return { ...render(wrap(content)), queryClient };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

/** Routes mocked fetch calls by URL substring; unmatched URLs fail the test loudly. */
export function mockFetch(routes: Record<string, () => Response | Promise<Response>>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = input.toString();
    const match = Object.keys(routes).find(key => url.includes(key));
    if (!match) throw new Error(`Unexpected fetch: ${url}`);
    const handler = routes[match];
    if (!handler) throw new Error(`No handler for ${match}`);
    return handler();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** A request that is never answered: it ends only when it's cancelled, as in a browser. */
export function stubHangingFetch(): void {
  vi.stubGlobal('fetch', (_input: RequestInfo | URL, init?: RequestInit) => {
    const signal = init?.signal;
    return new Promise((_resolve, reject) => {
      const fail = () => reject(signal?.reason as Error);
      if (signal?.aborted) fail();
      signal?.addEventListener('abort', fail);
    });
  });
}

/** URLs a fetch mock was called with that contain `fragment` (pages fetch several APIs). */
export function callsTo(fetchMock: ReturnType<typeof mockFetch>, fragment: string): URL[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(input.toString(), window.location.origin))
    .filter(url => url.href.includes(fragment));
}

/** jsdom's window is 1024 px wide, so components render as on desktop. Undo: vi.unstubAllGlobals(). */
export function stubPhone(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {}
  }));
}

/** The device's time zone. Undone by itself after the test (restoreMocks). */
export function stubTimeZone(timeZone: string): void {
  const options = new Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...options,
    timeZone
  });
}

/**
 * The browser's location and its permission; `unknown`: a browser that can't tell the permission.
 * Returns the permission, to change it later. Undo: vi.unstubAllGlobals().
 */
export function stubLocation(
  getCurrentPosition: Geolocation['getCurrentPosition'],
  permission: PermissionState | 'unknown' = 'granted'
): EventTarget & { state: PermissionState } {
  const status = Object.assign(new EventTarget(), {
    state: permission === 'unknown' ? 'prompt' : permission
  });
  vi.stubGlobal('navigator', {
    ...navigator,
    userAgent: navigator.userAgent,
    maxTouchPoints: 0,
    geolocation: { getCurrentPosition },
    permissions: permission === 'unknown' ? undefined : { query: vi.fn().mockResolvedValue(status) }
  });
  return status;
}
