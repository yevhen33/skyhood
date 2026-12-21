import axe from 'axe-core';
import { screen } from '@testing-library/react';
import { AppRoutes } from './AppRoutes';
import { jsonResponse, mockFetch, renderWithProviders } from '../test/utils';
import { kyivResult, makeForecastResponse } from '../test/fixtures';

afterEach(() => vi.unstubAllGlobals());

async function axeViolations(container: Element): Promise<string[]> {
  const results = await axe.run(container, {
    // jsdom has no layout or computed colours; contrast is covered by token checks and Lighthouse.
    rules: { 'color-contrast': { enabled: false } }
  });
  return results.violations.map(
    violation => `${violation.id}: ${violation.nodes.map(node => node.target.join(' ')).join(', ')}`
  );
}

describe('automated accessibility checks (axe)', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (_success: PositionCallback, failure: PositionErrorCallback) =>
          failure({ code: 1, message: 'denied' } as GeolocationPositionError)
      }
    });
    mockFetch({
      'v1/get': () => jsonResponse(kyivResult),
      'v1/forecast': () => jsonResponse(makeForecastResponse(14))
    });
  });

  it.each([
    ['/', 'Kyiv'],
    ['/search', /see the weather/i],
    ['/search/703448', 'Weather in Kyiv'],
    ['/news', 'World news'],
    ['/about', 'About the app'],
    ['/contacts', /ready for criticism/i],
    ['/privacy', 'Privacy'],
    ['/terms', 'Terms of use'],
    ['/nope', 'Page not found']
  ])('%s has no violations', async (route, heading) => {
    const { container } = renderWithProviders(<AppRoutes />, { route });
    await screen.findByRole('heading', { name: heading });
    expect(await axeViolations(container)).toEqual([]);
  });
});
