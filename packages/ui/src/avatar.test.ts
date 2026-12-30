import { formatAvatar, initials, labelWithInitials, parseAvatar } from './avatar.ts';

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

describe('labelWithInitials', () => {
  it.each([
    [null, 'Anna Kovalenko', 'AK, Account: Anna Kovalenko'],
    [null, 'Anna Cole', 'AC, Account: Anna Cole'],
    [null, 'Anna', 'Account: Anna'],
    ['wink-amber', 'Anna Kovalenko', 'Account: Anna Kovalenko'],
    [null, '', 'Account: ']
  ])('names the avatar %j of %j', (avatar, name, label) => {
    expect(labelWithInitials(`Account: ${name}`, { avatar, name })).toBe(label);
  });
});
