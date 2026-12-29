import { parseBrokenFeeds } from './newsFeed';
import { describe, expect, it } from 'vitest';
import { eventTitle, parseFeed, pinsOutsideFeed } from './newsFeed';

const quake = {
  id: 'us7000abcd',
  type: 'earthquake',
  isMajor: true,
  time: '2026-12-21T10:00:00Z',
  latitude: 1,
  longitude: 2,
  url: 'https://earthquake.usgs.gov/x',
  magnitude: 7.1,
  place: 'Kuril Islands'
};

describe('parseFeed', () => {
  it('reads the events and skips what it does not understand', () => {
    const events = parseFeed({
      events: [
        quake,
        { ...quake, id: 'x', type: 'meteor' },
        { ...quake, id: 'y', url: 'javascript:alert(1)' },
        {
          id: 'GDACS_FL_2',
          type: 'flood',
          time: 't',
          isMajor: false,
          url: 'https://gdacs.org',
          countries: ['ID', 3]
        }
      ]
    });
    expect(events.map(event => event.id)).toEqual(['us7000abcd', 'GDACS_FL_2']);
    expect(events[1]?.countries).toEqual(['ID']);
  });

  it('fails on an answer that is not the news', () => {
    expect(() => parseFeed({ error: 'unavailable' })).toThrow();
  });
});

describe('eventTitle', () => {
  it('names the event in the language of the panel', () => {
    const [earthquake] = parseFeed({ events: [quake] });
    expect(earthquake && eventTitle(earthquake, 'Earthquake', 'en')).toBe(
      'Earthquake M7.1 · Kuril Islands'
    );
    const [flood] = parseFeed({
      events: [
        {
          id: 'f',
          type: 'flood',
          time: 't',
          isMajor: false,
          url: 'https://g',
          countries: ['ID', 'MY']
        }
      ]
    });
    expect(flood && eventTitle(flood, 'Наводнение', 'ru')).toBe(
      'Наводнение · Индонезия · Малайзия'
    );
  });
});

describe('pinsOutsideFeed', () => {
  it('finds pins of events that are no longer in the feed', () => {
    const old = { eventId: 'old', decision: 'pinned' };
    const decisions = [
      old,
      { eventId: 'current', decision: 'pinned' },
      { eventId: 'hidden', decision: 'hidden' }
    ];
    expect(pinsOutsideFeed(decisions, [{ id: 'current' }])).toEqual([old]);
  });
});

describe('parseBrokenFeeds', () => {
  it('reads the ids, and none from an old answer', () => {
    expect([...parseBrokenFeeds({ brokenFeeds: [3, 'x'] })]).toEqual([3]);
    expect([...parseBrokenFeeds({ events: [] })]).toEqual([]);
  });
});
