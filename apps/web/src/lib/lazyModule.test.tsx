import { Suspense, type ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from 'react-error-boundary';
import { lazyModule, ModuleLoadError, needsReload, resetFailedModules } from './lazyModule';

const Page = ({ name }: { name: string }): ReactElement => <h1>{name}</h1>;

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

function show(load: () => Promise<{ default: typeof Page }>) {
  const errors: unknown[] = [];
  const Lazy = lazyModule(load);
  render(
    <ErrorBoundary
      onReset={resetFailedModules}
      onError={error => errors.push(error)}
      fallbackRender={({ resetErrorBoundary }) => (
        <button onClick={resetErrorBoundary}>Try again</button>
      )}>
      <Suspense fallback="Loading">
        <Lazy name="Privacy" />
      </Suspense>
    </ErrorBoundary>
  );
  return errors;
}
const retry = async () => userEvent.click(await screen.findByRole('button'));

it('downloads the code again after a failure', async () => {
  const load = vi
    .fn<() => Promise<{ default: typeof Page }>>()
    .mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
    .mockResolvedValue({ default: Page });
  const errors = show(load);
  await screen.findByRole('button');
  // Only a click tries again, never the page itself.
  expect(load).toHaveBeenCalledTimes(1);
  await retry();
  expect(await screen.findByRole('heading', { name: 'Privacy' })).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
  expect(errors).toHaveLength(1);
});

it('asks for a reload once a second download has failed, but not offline', async () => {
  const errors = show(() => Promise.reject(new TypeError('Failed to fetch')));
  await retry();
  await vi.waitFor(() => expect(errors).toHaveLength(2));
  expect(errors[0]).toBeInstanceOf(ModuleLoadError);
  expect(errors.map(needsReload)).toEqual([false, true]);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  expect(needsReload(errors[1])).toBe(false);
  expect(needsReload(new Error('Another'))).toBe(false);
});
