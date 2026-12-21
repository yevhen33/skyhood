import { formatAvatar, initials, parseAvatar } from './avatar.ts';

describe('parseAvatar', () => {
  it('reads a known character and colour', () => {
    expect(parseAvatar('wink-amber')).toEqual({ character: 'wink', color: 'amber' });
    expect(formatAvatar({ character: 'shy', color: 'sky' })).toBe('shy-sky');
  });

  it.each([null, undefined, '', 'sun', 'smile-pink', 'grin-blue', 'smile-blue-x', 'SMILE-BLUE'])(
    'falls back to initials for %j',
    value => {
      expect(parseAvatar(value)).toBeNull();
    }
  );
});

describe('initials', () => {
  it.each([
    ['Anna Kovalenko', 'AK'],
    ['Олег', 'ОЛ'],
    ['@sky_fan', 'SK'],
    ['  ', ''],
    ['😀 Smile', '😀S']
  ])('%j → %j', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
