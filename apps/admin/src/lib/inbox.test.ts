import { describe, expect, it } from 'vitest';
import { deletionDate, intentsFor, isInboxTab } from './inbox';

describe('inbox', () => {
  it('deletes 90 days after arrival', () => {
    expect(deletionDate('2026-12-22T09:12:00Z').toISOString()).toBe('2027-03-22T09:12:00.000Z');
  });

  it('offers what fits the tab, keeping and deleting everywhere', () => {
    expect(intentsFor('new', false)).toEqual(['read', 'archive', 'keep', 'delete']);
    expect(intentsFor('read', true)).toEqual(['unread', 'archive', 'unkeep', 'delete']);
    expect(intentsFor('archived', false)).toEqual(['restore', 'keep', 'delete']);
  });

  it('knows its tabs', () => {
    expect(isInboxTab('archived')).toBe(true);
    expect(isInboxTab('spam')).toBe(false);
  });
});
