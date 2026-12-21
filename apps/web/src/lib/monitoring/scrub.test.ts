import { scrubBreadcrumb, scrubEvent, scrubSpan, scrubTransaction, stripQuery } from './scrub';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.45&longitude=30.52';

describe('monitoring scrubbing', () => {
  it('strips query strings and fragments', () => {
    expect(stripQuery(FORECAST_URL)).toBe('https://api.open-meteo.com/v1/forecast');
    expect(stripQuery('/search#x')).toBe('/search');
    expect(stripQuery('/about')).toBe('/about');
  });

  it('drops console breadcrumbs and coordinates in request breadcrumbs', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'name=Olena' })).toBeNull();
    expect(
      scrubBreadcrumb({ category: 'fetch', data: { url: FORECAST_URL, status_code: 200 } })
    ).toEqual({
      category: 'fetch',
      data: { url: 'https://api.open-meteo.com/v1/forecast', status_code: 200 }
    });
    expect(
      scrubBreadcrumb({ category: 'navigation', data: { from: '/search?q=ky', to: '/search/1' } })
        ?.data
    ).toEqual({
      from: '/search',
      to: '/search/1'
    });
  });

  it('drops the time zone but keeps the rest of the culture context', () => {
    const event = scrubEvent({
      contexts: { culture: { locale: 'uk-UA', timezone: 'Europe/Kyiv' }, react: { version: '19' } }
    });
    expect(event.contexts).toEqual({ culture: { locale: 'uk-UA' }, react: { version: '19' } });
  });

  it('removes the user, headers, cookies and query strings from events', () => {
    const event = scrubEvent({
      user: { ip_address: '1.2.3.4' },
      request: {
        url: 'https://weather.example/search?q=lviv',
        query_string: 'q=lviv',
        cookies: { a: 'b' },
        headers: { 'User-Agent': 'x' }
      },
      breadcrumbs: [
        { category: 'console', message: 'secret' },
        { category: 'xhr', data: { url: FORECAST_URL } }
      ]
    });
    // An empty geo stops Sentry from looking up the city from the connection.
    expect(event.user).toEqual({ geo: {} });
    expect(event.request).toEqual({ url: 'https://weather.example/search' });
    expect(event.breadcrumbs).toEqual([
      { category: 'xhr', data: { url: 'https://api.open-meteo.com/v1/forecast' } }
    ]);
  });

  it('scrubs request spans in both span formats', () => {
    expect(
      scrubSpan({
        description: `GET ${FORECAST_URL}`,
        data: { url: FORECAST_URL, 'http.query': '?latitude=50.45' }
      })
    ).toEqual({
      description: 'GET https://api.open-meteo.com/v1/forecast',
      data: { url: 'https://api.open-meteo.com/v1/forecast' }
    });
    expect(
      scrubSpan({
        name: `GET ${FORECAST_URL}`,
        attributes: { 'url.full': FORECAST_URL, 'url.query': 'x' }
      })
    ).toEqual({
      name: 'GET https://api.open-meteo.com/v1/forecast',
      attributes: { 'url.full': 'https://api.open-meteo.com/v1/forecast' }
    });
    expect(scrubTransaction({ spans: [{ description: `GET ${FORECAST_URL}` }] }).spans).toEqual([
      { description: 'GET https://api.open-meteo.com/v1/forecast' }
    ]);
  });
});
