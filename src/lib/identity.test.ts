import { describe, expect, it } from 'vitest';
import { normalizeEmail, normalizeUserPhone, phoneLookupValues } from '@/lib/identity';

describe('identity normalization', () => {
  it('treats email as case-insensitive and trims whitespace', () => {
    expect(normalizeEmail('  Joysriram.Sarkar.56@Gmail.com ')).toBe('joysriram.sarkar.56@gmail.com');
    expect(normalizeEmail('')).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });

  it('stores canonical phone values', () => {
    expect(normalizeUserPhone('+91 75848 64899')).toBe('+917584864899');
    expect(normalizeUserPhone('  ')).toBeNull();
  });

  it('catches legacy bare-digit phone rows when checking duplicates', () => {
    const values = phoneLookupValues('+917584864899');
    expect(values).toContain('+917584864899');
    expect(values).toContain('917584864899');
    expect(values).toContain('7584864899');
  });
});
