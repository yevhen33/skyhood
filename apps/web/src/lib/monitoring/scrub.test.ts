import { scrubBreadcrumb, scrubEvent, scrubSpan, stripQuery } from './scrub';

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
      to: '/search/[id]'
    });
  });

  it('drops the labels of clicked elements, which name friends and cities', () => {
    expect(
      scrubBreadcrumb({
        category: 'ui.click',
        message:
          'div.flex > button.min-h-[20dvh][aria-label="Open the chat with "O]lena""][type="button"]'
      })
    ).toEqual({ category: 'ui.click', message: 'div.flex > button.min-h-[20dvh]' });
  });

  it('drops the time zone and the locale but keeps other contexts', () => {
    const event = scrubEvent({
      contexts: { culture: { locale: 'uk-UA', timezone: 'Europe/Kyiv' }, react: { version: '19' } }
    });
    expect(event.contexts).toEqual({ react: { version: '19' } });
  });

  it('hides which city page an error happened on', () => {
    const event = scrubEvent({
      transaction: '/uk/search/703448',
      request: { url: 'https://weather.example/uk/search/703448?from=share' }
    });
    expect(event.transaction).toBe('/uk/search/[id]');
    expect(event.request).toEqual({ url: 'https://weather.example/uk/search/[id]' });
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

  it('removes coordinates, the region and the device from spans', () => {
    expect(
      scrubSpan({
        name: `GET ${FORECAST_URL}`,
        attributes: {
          'url.full': FORECAST_URL,
          'url.query': 'latitude=50.45',
          'culture.timezone': 'Europe/Kyiv',
          'culture.locale': 'uk-UA',
          'device.processor_count': 8,
          'network.connection.rtt': 50,
          'browser.web_vital.lcp.value': 900
        }
      })
    ).toEqual({
      name: 'GET https://api.open-meteo.com/v1/forecast',
      attributes: {
        'url.full': 'https://api.open-meteo.com/v1/forecast',
        'browser.web_vital.lcp.value': 900
      }
    });
  });

  it('hides cities and labels in spans', () => {
    const button = 'li > button[aria-label="Remove Lviv from favorites"]';
    expect(
      scrubSpan({
        name: button,
        attributes: {
          'browser.web_vital.inp.target': button,
          'url.path': '/search/703448',
          'url.full': 'https://weather.example/search/703448?x=1',
          'sentry.segment.name': '/search/703448'
        }
      })
    ).toEqual({
      name: 'li > button',
      attributes: {
        'browser.web_vital.inp.target': 'li > button',
        'url.path': '/search/[id]',
        'url.full': 'https://weather.example/search/[id]',
        'sentry.segment.name': '/search/[id]'
      }
    });
  });
});
