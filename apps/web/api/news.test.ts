import { newsResponseSchema, type NewsResponse } from '../src/lib/newsSchema';
import { applyDecisions, GET, toEarthquakes, toEnso, toGdacs, toStormsAndVolcanoes } from './news';

const NOW = Date.parse('2026-12-18T18:00:00Z');
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

interface QuakeOptions {
  mag?: number | null;
  alert?: string | null;
  daysAgo?: number;
  type?: string;
}

function quake(id: string, options: QuakeOptions = {}) {
  const { mag = 6.5, alert = 'green', daysAgo = 1, type = 'earthquake' } = options;
  return {
    id,
    properties: {
      type,
      mag,
      place: 'Vanuatu region',
      time: NOW - daysAgo * DAY,
      alert,
      url: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`
    },
    geometry: { type: 'Point', coordinates: [167.5, -15.2, 10] }
  };
}

const iso = (hoursAgo: number) => new Date(NOW - hoursAgo * HOUR).toISOString();

function storm(id: number, title: string, hoursAgo: number, ...winds: number[]) {
  return {
    id: `EONET_${id}`,
    title,
    closed: null,
    categories: [{ id: 'severeStorms' }],
    sources: [{ id: 'JTWC', url: 'https://www.metoc.navy.mil/jtwc/products/sh0727.tcw' }],
    geometry: winds.map((magnitudeValue, index) => ({
      date: iso(hoursAgo + (winds.length - 1 - index) * 6),
      type: 'Point',
      coordinates: [-165.7 + index, -10.5],
      magnitudeValue,
      magnitudeUnit: 'kts'
    }))
  };
}

function volcano(id: number, title: string, daysAgo: number) {
  return {
    id: `EONET_${id}`,
    title,
    categories: [{ id: 'volcanoes' }],
    sources: [{ id: 'SIVolcano', url: 'https://volcano.si.edu/volcano.cfm?vn=267020' }],
    geometry: [
      {
        date: iso(daysAgo * 24),
        type: 'Point',
        coordinates: [125.4, 2.78],
        magnitudeValue: null,
        magnitudeUnit: null
      }
    ]
  };
}

interface GdacsOptions {
  type?: 'FL' | 'WF' | 'DR';
  id?: number;
  alert?: string;
  episodeAlert?: string;
  /** Since the end; negative while it lasts. */
  endedDaysAgo?: number;
  hectares?: number;
  countries?: string[];
}

/** GDACS times have no zone. */
const gdacsTime = (time: number) => new Date(time).toISOString().slice(0, 19);

function gdacs(options: GdacsOptions = {}) {
  const {
    type = 'FL',
    id = 1,
    alert = 'Orange',
    episodeAlert = alert,
    endedDaysAgo = -1,
    hectares = 0,
    countries = ['IN']
  } = options;
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [78.6, 11.3] },
    properties: {
      eventtype: type,
      eventid: id,
      alertlevel: alert,
      episodealertlevel: episodeAlert,
      fromdate: gdacsTime(NOW - 40 * DAY),
      todate: gdacsTime(NOW - endedDaysAgo * DAY),
      affectedcountries: countries.map(iso2 => ({ iso2, iso3: 'XXX', countryname: iso2 })),
      severitydata: { severity: hectares, severitytext: '', severityunit: 'ha' },
      url: { report: `https://www.gdacs.org/report.aspx?eventid=${id}&eventtype=${type}` }
    }
  };
}

// The markup around the status is as untidy on the real page.
const ensoPage = (status: string, date = '10 December 2026') => `
  <td align="center"><font size="4">\n\t\t${date}\t\t</font></td>
  <p align="center"><strong>ENSO Alert System Status: </font>
  <a href="./enso-alert-readme.shtml"><font size="2">
  <span style="color:red">${status}</span>
  </strong></font></a></p>
  <p>During November, El Ni&ntilde;o continued to strengthen.</p>`;

describe('toEarthquakes', () => {
  const ids = (...features: unknown[]) =>
    toEarthquakes({ features }, NOW).map(({ id, isMajor }) => (isMajor ? `${id}!` : id));

  it('keeps strong earthquakes and those with an impact alert', () => {
    expect(
      ids(
        quake('strong', { mag: 6.5 }),
        quake('weaker', { mag: 6.4 }),
        quake('harmful', { mag: 5.4, alert: 'yellow' }),
        quake('major', { mag: 7 }),
        quake('deadly', { mag: 5.9, alert: 'orange' }),
        quake('noAlert', { mag: 6, alert: null })
      )
    ).toEqual(['strong', 'harmful', 'major!', 'deadly!']);
  });

  it('keeps them for a week, major ones for two', () => {
    expect(
      ids(
        quake('a', { daysAgo: 7 }),
        quake('b', { daysAgo: 7.1 }),
        quake('c', { mag: 7.5, daysAgo: 14 }),
        quake('d', { mag: 7.5, daysAgo: 14.1 })
      )
    ).toEqual(['a', 'c!']);
  });

  it('leaves out explosions and records without a magnitude', () => {
    expect(ids(quake('a', { type: 'explosion' }), quake('b', { mag: null }))).toEqual([]);
  });

  it('skips a malformed record, but fails when none is readable', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(ids(quake('a'), { id: 5 })).toEqual(['a']);
    expect(log).toHaveBeenCalledOnce();
    expect(() => ids({ id: 5 })).toThrow(/Unknown format/);
    expect(() => toEarthquakes({ items: [] }, NOW)).toThrow();
    expect(ids()).toEqual([]);
  });
});

describe('toStormsAndVolcanoes', () => {
  const convert = (...events: unknown[]) => toStormsAndVolcanoes({ events }, NOW);

  it('describes a storm by its last position and its strongest wind', () => {
    const [event] = convert(storm(1, 'Super Typhoon Ragasa', 12, 50, 130, 90));
    expect(event).toEqual({
      type: 'storm',
      id: 'EONET_1',
      isMajor: true,
      name: 'Ragasa',
      time: iso(12),
      latitude: -10.5,
      longitude: -163.7,
      maxWind: 66.9,
      url: 'https://worldview.earthdata.nasa.gov/?t=2026-12-18&e=EONET_1,2026-12-18'
    });
  });

  it('keeps storms of hurricane strength until two days after the last position', () => {
    const events = convert(
      storm(1, 'Hurricane A', 48, 64),
      storm(2, 'Hurricane B', 49, 100),
      storm(3, 'Tropical Storm C', 1, 63),
      storm(4, 'Cyclone D', 1, 95),
      storm(5, 'Subtropical Storm E', 1, 96)
    );
    expect(events.map(event => [event.id, event.isMajor]).toSorted()).toEqual([
      ['EONET_1', false],
      ['EONET_4', false],
      ['EONET_5', true]
    ]);
  });

  it('merges two entries of one storm, but not storms months apart', () => {
    const events = convert(
      storm(1, 'Tropical Cyclone Xavier', 5 * 24, 130),
      storm(2, 'Tropical Cyclone Xavier', 6, 70)
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: 'EONET_2', isMajor: true, maxWind: 66.9 });

    const apart = convert(
      storm(1, 'Tropical Cyclone Xavier', 9 * 24, 130),
      storm(2, 'Tropical Cyclone Xavier', 6, 70)
    );
    expect(apart[0]).toMatchObject({ id: 'EONET_2', isMajor: false });
  });

  it('splits the name of a volcano from its country', () => {
    const events = convert(
      volcano(1, 'Karangtang Volcano, Indonesia', 14),
      volcano(2, 'Piton de la Fournaise, Reunion (France)', 1),
      volcano(3, 'Etna Volcano', 1),
      volcano(4, 'Old Volcano, Peru', 15)
    );
    expect(events).toMatchObject([
      { name: 'Karangtang', place: 'Indonesia', url: expect.stringContaining('volcano.si.edu') },
      { name: 'Piton de la Fournaise', place: 'Reunion (France)' },
      { name: 'Etna', place: undefined }
    ]);
  });
});

describe('toGdacs', () => {
  it('keeps orange and red floods until a week after they end', () => {
    const { events } = toGdacs(
      [
        gdacs({ id: 1 }),
        gdacs({ id: 2, alert: 'Red', endedDaysAgo: 6 }),
        gdacs({ id: 3, endedDaysAgo: 8 }),
        gdacs({ id: 4, alert: 'Green' })
      ],
      NOW
    );
    expect(events).toEqual([
      {
        type: 'flood',
        id: 'GDACS_FL_1',
        isMajor: false,
        time: new Date(NOW - 40 * DAY).toISOString(),
        latitude: 11.3,
        longitude: 78.6,
        url: 'https://www.gdacs.org/report.aspx?eventid=1&eventtype=FL',
        countries: ['IN']
      },
      expect.objectContaining({ id: 'GDACS_FL_2', isMajor: true })
    ]);
  });

  it('keeps wildfires with an alert or from 50,000 ha, while they burn', () => {
    const { events } = toGdacs(
      [
        gdacs({ type: 'WF', id: 1, alert: 'Green', hectares: 119_738.4 }),
        gdacs({ type: 'WF', id: 2, alert: 'Orange', hectares: 900 }),
        gdacs({ type: 'WF', id: 3, alert: 'Green', hectares: 49_999 }),
        gdacs({ type: 'WF', id: 4, alert: 'Green', hectares: 80_000, endedDaysAgo: 3 })
      ],
      NOW
    );
    expect(events.map(event => event.type === 'wildfire' && [event.id, event.area])).toEqual([
      ['GDACS_WF_1', 119_738],
      ['GDACS_WF_2', 900]
    ]);
  });

  it('lists droughts as they are now, the oldest first', () => {
    const old = gdacs({ type: 'DR', id: 1, countries: ['BR', 'bo', '', 'BR'] });
    old.properties.fromdate = gdacsTime(NOW - 400 * DAY);
    const { events, droughts } = toGdacs(
      [
        gdacs({ type: 'DR', id: 2 }),
        old,
        // Was orange, is milder now.
        gdacs({ type: 'DR', id: 3, alert: 'Orange', episodeAlert: 'Green' }),
        gdacs({ type: 'DR', id: 4, endedDaysAgo: 31 })
      ],
      NOW
    );
    expect(events).toEqual([]);
    expect(droughts).toEqual([
      {
        id: 'GDACS_DR_1',
        countries: ['BR', 'BO'],
        since: '2025-11-13',
        url: 'https://www.gdacs.org/report.aspx?eventid=1&eventtype=DR'
      },
      expect.objectContaining({ id: 'GDACS_DR_2', since: '2026-11-08' })
    ]);
  });

  it('keeps the newest episode of an event', () => {
    const { events } = toGdacs(
      [gdacs({ id: 1, endedDaysAgo: 20 }), gdacs({ id: 1, endedDaysAgo: 1 })],
      NOW
    );
    expect(events).toHaveLength(1);
  });

  it('skips a malformed record, but fails when none is readable', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = { properties: { eventtype: 'FL' } };
    expect(toGdacs([broken, gdacs()], NOW).events).toHaveLength(1);
    expect(console.error).toHaveBeenCalledOnce();
    expect(() => toGdacs([broken], NOW)).toThrow('Unknown format');
  });
});

describe('toEnso', () => {
  it.each([
    ['El Ni&ntilde;o Advisory', 'elNino', 'active'],
    ['El Niño Watch', 'elNino', 'watch'],
    ['La Ni&ntilde;a Advisory', 'laNina', 'active'],
    ['Final El Ni&ntilde;o Advisory / La Ni&ntilde;a Watch', 'laNina', 'watch'],
    ['Final La Ni&ntilde;a Advisory', 'neutral', null],
    ['Not Active', 'neutral', null]
  ])('reads "%s"', (status, phase, stage) => {
    expect(toEnso(ensoPage(status))).toMatchObject({ phase, stage, issued: '2026-12-10' });
  });

  it('fails when the page has changed', () => {
    expect(() => toEnso('<html>Moved</html>')).toThrow('No ENSO status');
    expect(() => toEnso(ensoPage('Something new'))).toThrow('Unknown ENSO status');
    expect(() => toEnso(ensoPage('Not Active', 'soon'))).toThrow('No ENSO status');
  });
});

describe('applyDecisions', () => {
  const event = (id: string) =>
    ({ ...toEarthquakes({ features: [quake(id, { daysAgo: 0.1 })] }, NOW)[0], id }) as Parameters<
      typeof applyDecisions
    >[0][number];

  it('keeps the order within pinned and within the rest', () => {
    const events = ['a', 'b', 'c', 'd'].map(event);
    const ids = applyDecisions(events, [
      { event_id: 'd', decision: 'pinned' },
      { event_id: 'b', decision: 'pinned' },
      { event_id: 'c', decision: 'hidden' }
    ]).map(e => e.id);
    expect(ids).toEqual(['b', 'd', 'a']);
  });

  it('applies to a storm listed twice, whichever id is the newest', () => {
    const storms = toStormsAndVolcanoes(
      { events: [storm(1, 'Hurricane A', 20, 100), storm(2, 'Hurricane A', 2, 90)] },
      NOW
    );
    expect(storms.map(({ id }) => id)).toEqual(['EONET_2']);
    expect(applyDecisions(storms, [{ event_id: 'EONET_1', decision: 'hidden' }])).toEqual([]);
    const [pinned] = applyDecisions(storms, [{ event_id: 'EONET_1', decision: 'pinned' }]);
    expect(pinned?.id).toBe('EONET_1');
    expect(applyDecisions(storms, [])[0]).not.toHaveProperty('otherIds');
  });

  it('applies to an earthquake whose main id has changed', () => {
    const { properties, ...rest } = quake('aka2');
    const features = [{ ...rest, properties: { ...properties, ids: ',us1,aka2,' } }];
    const quakes = toEarthquakes({ features }, NOW);
    expect(quakes[0]).toMatchObject({ id: 'aka2', otherIds: ['us1'] });
    expect(applyDecisions(quakes, [{ event_id: 'us1', decision: 'hidden' }])).toEqual([]);
    expect(applyDecisions(quakes, [])[0]).not.toHaveProperty('otherIds');
  });
});

describe('GET /api/news', () => {
  const ok = {
    usgs: () => Response.json({ features: [quake('small', { daysAgo: 0.1 })] }),
    eonet: () =>
      Response.json({ events: [storm(1, 'Hurricane A', 20, 100), volcano(2, 'Etna, Italy', 2)] }),
    noaa: () => new Response(ensoPage('El Ni&ntilde;o Advisory')),
    gdacs: (url: URL) =>
      url.searchParams.get('eventlist') === 'WF'
        ? Response.json({ features: [gdacs({ type: 'WF', hectares: 60_000 })] })
        : Response.json({ features: [gdacs({ id: 2 }), gdacs({ type: 'DR', id: 3 })] }),
    supabase: () => Response.json([]),
    sections: () => Response.json({ sections: [], posts: [] })
  };

  function mockSources(changes: Partial<Record<keyof typeof ok, (url: URL) => Response>> = {}) {
    const sources = { ...ok, ...changes };
    const fetchMock = vi.fn(async (input: string | URL, _init?: RequestInit) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/public_news')) return sources.sections(url);
      if (url.host === 'db.example') return sources.supabase(url);
      if (url.host.startsWith('earthquake')) return sources.usgs(url);
      if (url.host.startsWith('eonet')) return sources.eonet(url);
      return url.host === 'www.gdacs.org' ? sources.gdacs(url) : sources.noaa(url);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  const get = (search = '') => GET(new Request(`https://weather.example/api/news${search}`));
  const down = () => new Response('down', { status: 503 });

  beforeEach(() => {
    vi.setSystemTime(NOW);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // Whatever a local .env holds, these tests decide whether Supabase is there.
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  describe('with decisions from the admin panel', () => {
    beforeEach(() => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://db.example');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    });

    it('leaves hidden events out and puts pinned ones first', async () => {
      mockSources();
      const before = newsResponseSchema.parse(await (await get()).json()).events.map(e => e.id);
      const [storm, , volcano, flood] = before;
      const fetchMock = mockSources({
        supabase: () =>
          Response.json([
            { event_id: storm, decision: 'hidden' },
            { event_id: flood, decision: 'pinned' },
            { event_id: 'gone_long_ago', decision: 'pinned' }
          ])
      });
      const response = await get();
      expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=900,');
      const after = newsResponseSchema.parse(await response.json()).events.map(e => e.id);
      expect(after).toEqual([flood, before[1], volcano, before[4]]);

      const [url, init] =
        fetchMock.mock.calls.find(([input]) => String(input).endsWith('_decisions')) ?? [];
      expect(String(url)).toBe('https://db.example/rest/v1/rpc/public_news_decisions');
      expect(init).toMatchObject({ method: 'POST', headers: { apikey: 'sb_publishable_test' } });
    });

    it('still answers when the database is down, and asks again soon', async () => {
      mockSources({ supabase: down });
      const response = await get();
      expect(response.status).toBe(200);
      expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
      const body = newsResponseSchema.parse(await response.json());
      expect(body.events).toHaveLength(5);
      expect(body.unavailable).toEqual([]);
      expect(console.error).toHaveBeenCalledOnce();
    });

    it('adds the sections of the admins, and does without them', async () => {
      const names = { en: 'App', uk: 'Застосунок', ru: 'Приложение' };
      const post = { id: 1, section: 'app', time: '2026-12-18T10:00:00Z', url: null };
      const news = {
        sections: [{ slug: 'app', names }],
        posts: [{ ...post, titles: names, bodies: names }]
      };
      mockSources({ sections: () => Response.json(news) });
      const body = newsResponseSchema.parse(await (await get()).json());
      expect(body).toMatchObject({ sections: news.sections, posts: news.posts, headlines: [] });

      // They stay when every source of events fails.
      mockSources({
        sections: () => Response.json(news),
        usgs: down,
        eonet: down,
        noaa: down,
        gdacs: down
      });
      const alone = await get();
      expect(alone.status).toBe(200);
      const left = newsResponseSchema.parse(await alone.json());
      expect(left).toMatchObject({ posts: news.posts, events: [] });
      expect(left.unavailable).toHaveLength(4);

      // The feeds are read by the server alone; without them the answer is soon renewed.
      vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
      mockSources({
        sections: () => Response.json(news),
        supabase: url => (url.pathname.endsWith('_to_read') ? down() : Response.json([]))
      });
      const partial = await get();
      expect(partial.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
      vi.stubEnv('SUPABASE_SECRET_KEY', '');

      mockSources({ sections: down });
      const response = await get();
      expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
      expect(newsResponseSchema.parse(await response.json()).events).toHaveLength(5);
    });
  });

  it('does not ask for decisions without Supabase', async () => {
    const fetchMock = mockSources();
    await get();
    expect(fetchMock.mock.calls.some(([input]) => new URL(input).host === 'db.example')).toBe(
      false
    );
  });

  it('returns major events first, then the newest, and lets the CDN keep them', async () => {
    mockSources();
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=900,');

    const body = newsResponseSchema.parse(await response.json());
    expect(body.events.map(event => event.type)).toEqual([
      'storm',
      'earthquake',
      'volcano',
      'flood',
      'wildfire'
    ]);
    expect(body).toMatchObject({
      updatedAt: '2026-12-18T18:00:00.000Z',
      enso: { phase: 'elNino', stage: 'active' },
      droughts: [{ id: 'GDACS_DR_3' }],
      unavailable: []
    });
  });

  it('returns at most 20 events', async () => {
    const features = Array.from({ length: 30 }, (_, i) => quake(`q${i}`, { daysAgo: i / 10 }));
    mockSources({ usgs: () => Response.json({ features }) });
    const body = (await (await get()).json()) as NewsResponse;
    expect(body.events).toHaveLength(20);
  });

  it.each([
    ['usgs', 'earthquakes'],
    ['eonet', 'stormsAndVolcanoes'],
    ['noaa', 'enso'],
    ['gdacs', 'gdacs']
  ] as const)('works without %s, says so, and asks again soon', async (source, name) => {
    mockSources({ [source]: down });
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
    const body = newsResponseSchema.parse(await response.json());
    expect(body.unavailable).toEqual([name]);
    expect(body.events.length).toBeGreaterThan(0);
    expect(console.error).toHaveBeenCalledOnce();
  });

  it.each([
    ['WF', 'flood'],
    ['FL;DR', 'wildfire']
  ])('shows the rest of GDACS and says so when only the %s search fails', async (failed, type) => {
    mockSources({
      usgs: down,
      eonet: down,
      noaa: down,
      gdacs: url => {
        if (url.searchParams.get('eventlist') === failed) return down();
        return Response.json({
          features: [
            type === 'flood' ? gdacs({ id: 1 }) : gdacs({ type: 'WF', id: 1, hectares: 60_000 })
          ]
        });
      }
    });
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
    const body = newsResponseSchema.parse(await response.json());
    expect(body.unavailable).toContain('gdacs');
    expect(body.events.map(event => event.type)).toEqual([type]);
  });

  it('is an error, not an empty list, when every source fails', async () => {
    mockSources({
      usgs: () => Response.json({ changed: true }),
      eonet: () => {
        throw new TypeError('fetch failed');
      },
      noaa: down,
      gdacs: down
    });
    const response = await get();
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'unavailable' });
  });

  it('keeps floods and the first fires when a later wildfire page fails, and says so', async () => {
    const fires = Array.from({ length: 100 }, (_, i) =>
      gdacs({ type: 'WF', id: i, alert: 'Orange', hectares: 10 })
    );
    mockSources({
      gdacs: url => {
        if (url.searchParams.get('eventlist') !== 'WF') {
          return Response.json({ features: [gdacs({ type: 'FL', id: 500, alert: 'Red' })] });
        }
        if (url.searchParams.get('pagenumber') === '1') return Response.json({ features: fires });
        throw new TypeError('fetch failed');
      }
    });
    const response = await get();
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
    const body = newsResponseSchema.parse(await response.json());
    expect(body.unavailable).toEqual(['gdacs']);
    expect(body.events.some(event => event.type === 'flood')).toBe(true);
    expect(body.events.some(event => event.type === 'wildfire')).toBe(true);
  });

  it('asks GDACS for recent alerts and pages through the fires, naming itself', async () => {
    const page = (size: number, from: number) =>
      Array.from({ length: size }, (_, i) =>
        gdacs({ type: 'WF', id: from + i, alert: 'Green', hectares: 10 })
      );
    const fetchMock = mockSources({
      gdacs: url => {
        if (url.searchParams.get('eventlist') !== 'WF') return new Response(null, { status: 204 });
        const number = Number(url.searchParams.get('pagenumber'));
        return Response.json({ features: number < 3 ? page(100, number * 100) : [] });
      }
    });
    const body = newsResponseSchema.parse(await (await get()).json());
    expect(body.unavailable).toEqual([]);
    expect(body.droughts).toEqual([]);

    const asked = fetchMock.mock.calls.filter(([url]) => new URL(url).host === 'www.gdacs.org');
    expect(asked.map(([url]) => Object.fromEntries(new URL(url).searchParams))).toEqual([
      expect.objectContaining({
        eventlist: 'FL;DR',
        alertlevel: 'Orange;Red',
        fromdate: '2026-11-18',
        todate: '2026-12-18'
      }),
      expect.objectContaining({ eventlist: 'WF', fromdate: '2026-12-16', pagenumber: '1' }),
      expect.objectContaining({ pagenumber: '2' }),
      expect.objectContaining({ pagenumber: '3' })
    ]);
    expect(new Headers(asked[0]?.[1]?.headers).get('User-Agent')).toMatch(/^Skyhood/);
    // One deadline for all pages of fires.
    expect(new Set(asked.slice(1).map(([, init]) => init?.signal)).size).toBe(1);
  });

  it('does not let a made-up parameter past the cache', async () => {
    const fetchMock = mockSources();
    expect((await get('?x=1')).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
