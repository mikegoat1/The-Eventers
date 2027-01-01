import { toSearchPattern } from '../src/utils/toSearchPattern';

describe('toSearchPattern', () => {
  it.each(['(', '[', 'C++', 'a.b', '(a+)+$'])(
    'matches %s as literal text',
    (input) => {
      const pattern = new RegExp(`^${toSearchPattern(input)}$`);
      expect(pattern.test(input)).toBe(true);
    }
  );

  it('does not treat a dot as a wildcard', () => {
    expect(new RegExp(toSearchPattern('a.b')).test('axb')).toBe(false);
  });

  it('handles missing and repeated parameters', () => {
    expect(toSearchPattern(undefined)).toBe('');
    expect(toSearchPattern(['music', 'art'])).toBe('music');
  });
});
