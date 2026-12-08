/**
 * Ambassador referral codes on the signup form.
 *
 * `?ref=CODE` links are shared by ambassadors. The code is remembered for 30
 * days (so a student can read the landing page first and sign up later) and is
 * only ever a hint: the backend decides whether the code is valid, active and
 * not the student's own account.
 */
import { readJson, safeRemove, safeSet } from "./storage";

export const REFERRAL_STORAGE_KEY = "mdq.referral";
export const REFERRAL_TTL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Codes are short, upper-case and alphanumeric (same rule as the backend). */
export const REFERRAL_CODE_PATTERN = /^[A-Z0-9]{4,16}$/;

export interface StoredReferral {
  code: string;
  savedAt: number;
}

/** Trim + upper-case; anything that is not a plausible code becomes "". */
export function normalizeReferralCode(value: string | null | undefined): string {
  const code = String(value ?? "").trim().toUpperCase();
  return REFERRAL_CODE_PATTERN.test(code) ? code : "";
}

/** A remembered code is fresh for 30 days and never trusts a future timestamp. */
export function isReferralFresh(savedAt: number, now: number = Date.now()): boolean {
  return Number.isFinite(savedAt) && savedAt <= now && now - savedAt < REFERRAL_TTL_DAYS * DAY_MS;
}

/** Read the ?ref= value out of a query string ("?ref=ABC123" or "ref=ABC123"). */
export function referralFromSearch(search: string): string {
  try {
    const query = search.startsWith("?") ? search : `?${search}`;
    return normalizeReferralCode(new URLSearchParams(query).get("ref"));
  } catch {
    return "";
  }
}

/** The still-fresh stored code, or "" (an expired or malformed value is dropped). */
export function readStoredReferral(now: number = Date.now()): string {
  const stored = readJson<Partial<StoredReferral>>(REFERRAL_STORAGE_KEY);
  if (!stored || typeof stored.code !== "string") return "";
  const code = normalizeReferralCode(stored.code);
  const savedAt = Number(stored.savedAt);
  if (!code || !isReferralFresh(savedAt, now)) {
    clearStoredReferral();
    return "";
  }
  return code;
}

/** Remember a code for 30 days; returns the normalised code ("" when invalid). */
export function storeReferral(code: string | null | undefined, now: number = Date.now()): string {
  const normalized = normalizeReferralCode(code);
  if (!normalized) return "";
  safeSet(REFERRAL_STORAGE_KEY, JSON.stringify({ code: normalized, savedAt: now } as StoredReferral));
  return normalized;
}

export function clearStoredReferral(): void {
  safeRemove(REFERRAL_STORAGE_KEY);
}

/**
 * Value to prefill the signup form with: a code in the URL wins and refreshes
 * the 30-day window, otherwise a still-fresh remembered code is used.
 */
export function captureReferralFromSearch(search: string, now: number = Date.now()): string {
  const fromUrl = referralFromSearch(search);
  if (fromUrl) return storeReferral(fromUrl, now);
  return readStoredReferral(now);
}
