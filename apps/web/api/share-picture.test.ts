import sharp from 'sharp';
import { GET } from './share-picture';

function mockGeocoder(answer: () => Response | Promise<Response>) {
  const fetchMock = vi.fn((_input: string | URL) => Promise.resolve(answer()));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function picture(query: string): Promise<Response> {
  return GET(new Request(`https://weather.example/api/share-picture?${query}`));
}

/** How far white letters reach in the room for the name, against the same picture without a name. */
async function nameBox(response: Response, language: string) {
  const area = { left: 36, top: 130, width: 640, height: 385 };
  const pixels = async (input: string | Buffer) =>
    sharp(input).extract(area).greyscale().raw().toBuffer();
  const drawn = await pixels(Buffer.from(await response.arrayBuffer()));
  const empty = await pixels(`share-picture/city.${language}.png`);
  let [left, right, top, bottom] = [area.width, 0, area.height, 0];
  drawn.forEach((value, index) => {
    if (value - (empty[index] ?? 0) < 60) return;
    const x = index % area.width;
    const y = Math.floor(index / area.width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  });
  return {
    left: left + area.left,
    right: right + area.left,
    top: top + area.top,
    bottom: bottom + area.top
  };
}

describe('share picture function', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['uk', 'Львів'],
    ['uk', 'Їжакевичі'],
    ['en', 'Łódź'],
    ['en', 'Al Maḩallah al Kubrá'],
    ['ru', 'Петропавловск-Камчатский'],
    ['en', 'San Fernando del Valle de Catamarca'],
    ['en', 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogoch']
  ])('writes the name in its place (%s, %s)', async (language, name) => {
    const fetchMock = mockGeocoder(() => Response.json({ name }));
    const response = await picture(`id=1&lang=${language}`);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/jpeg');
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=');
    expect(new URL(String(fetchMock.mock.calls[0]?.[0])).searchParams.get('language')).toBe(
      language
    );
    const file = Buffer.from(await response.clone().arrayBuffer());
    expect(await sharp(file).metadata()).toMatchObject({ width: 1200, height: 630 });
    // WhatsApp leaves out larger pictures.
    expect(file.length).toBeLessThan(300_000);

    const box = await nameBox(response, language);
    expect(box.left).toBeGreaterThanOrEqual(78);
    expect(box.right).toBeLessThanOrEqual(630);
    expect(box.right - box.left).toBeGreaterThan(200);
    expect(box.top).toBeGreaterThan(180);
    expect(box.bottom).toBeLessThanOrEqual(500);
  });

  it.each([
    ['a bad id', 'id=1;DROP&lang=uk', () => Response.json({ name: 'X' })],
    ['an unknown id', 'id=9&lang=uk', () => new Response('{}', { status: 400 })],
    ['letters we have no font for', 'id=9&lang=uk', () => Response.json({ name: '東京' })]
  ])('shows the picture without a city for %s', async (_case, query, answer) => {
    mockGeocoder(answer);
    const response = await picture(query);
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('https://weather.example/og-image.uk.jpg');
  });

  it('tries again soon when the geocoder fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockGeocoder(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    const response = await picture('id=9&lang=en');
    expect(response.headers.get('Location')).toBe('https://weather.example/og-image.jpg');
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=60');
  });

  it('draws a picture at one address only', async () => {
    const fetchMock = mockGeocoder(() => Response.json({ name: 'Lviv' }));
    const response = await picture('id=1&lang=uk&x=1');
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(
      'https://weather.example/api/share-picture?id=1&lang=uk'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('takes markup in a name as text', async () => {
    mockGeocoder(() => Response.json({ name: '<b>A & B' }));
    expect((await picture('id=1&lang=en')).status).toBe(200);
  });
});
