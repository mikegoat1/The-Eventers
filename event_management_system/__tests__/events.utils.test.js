import { getEventImage, sortUpcomingFirst } from '../src/utils/events';

describe('event helpers', () => {
  it('lists upcoming events soonest first, then past events newest first', () => {
    const now = new Date('2027-01-10T00:00:00Z').getTime();
    const events = [
      { name: 'old', date: '2022-01-01T00:00:00Z' },
      { name: 'later', date: '2027-02-01T00:00:00Z' },
      { name: 'recent', date: '2027-01-09T00:00:00Z' },
      { name: 'next', date: '2027-01-11T00:00:00Z' },
    ];

    expect(sortUpcomingFirst(events, now).map(({ name }) => name)).toEqual([
      'next',
      'later',
      'recent',
      'old',
    ]);
  });

  it('falls back to the general image for an unknown category', () => {
    expect(getEventImage('Music')).toContain('music.svg');
    expect(getEventImage(undefined)).toContain('other.svg');
  });
});
