import { normalizePhoneToE164 } from '@/lib/phone';

/**
 * Email identity is case-insensitive: "Admin@Shop.com" and "admin@shop.com"
 * must never become two accounts, so we always store and compare lowercase.
 */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.toLowerCase() : null;
}

/**
 * Canonical phone value used when storing a user. Keeps the same closed
 * behaviour as auth (no fuzzy region guessing).
 */
export function normalizeUserPhone(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return normalizePhoneToE164(value.trim()) ?? value.trim();
}

/**
 * Phone columns can hold older non-canonical values (bare 10 digits) next to
 * canonical E.164 values. Compare every equivalent spelling so the same
 * number cannot be attached to a second account.
 */
export function phoneLookupValues(value: unknown): string[] {
  const canonical = normalizeUserPhone(value);
  if (!canonical) return [];
  const digits = canonical.replace(/\D/g, '');
  return [...new Set([canonical, digits, digits.slice(-10)].filter(Boolean))];
}
