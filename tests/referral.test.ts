import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REFERRAL_TTL_DAYS,
  captureReferralFromSearch,
  clearStoredReferral,
  isReferralFresh,
  normalizeReferralCode,
  readStoredReferral,
  referralFromSearch,
  storeReferral,
} from "../src/lib/referral";

test("referral codes are normalised the same way as the backend", () => {
  assert.equal(normalizeReferralCode("  amb2026 "), "AMB2026");
  assert.equal(normalizeReferralCode("ab12"), "AB12");
  assert.equal(normalizeReferralCode("ABC-123"), "");
  assert.equal(normalizeReferralCode("abc"), "");
  assert.equal(normalizeReferralCode("A".repeat(17)), "");
  assert.equal(normalizeReferralCode(null), "");
  assert.equal(normalizeReferralCode(undefined), "");
});

test("?ref= is read from the query string and invalid values are ignored", () => {
  assert.equal(referralFromSearch("?ref=amb2026&sharedCat=abc"), "AMB2026");
  assert.equal(referralFromSearch("ref=ABC123"), "ABC123");
  assert.equal(referralFromSearch("?ref=not%20a%20code"), "");
  assert.equal(referralFromSearch("?sharedCat=abc"), "");
  assert.equal(referralFromSearch(""), "");
});

test("a remembered code expires after 30 days and future timestamps are rejected", () => {
  const now = Date.UTC(2026, 0, 31);
  assert.equal(isReferralFresh(now - 29 * 24 * 60 * 60 * 1000, now), true);
  assert.equal(isReferralFresh(now - REFERRAL_TTL_DAYS * 24 * 60 * 60 * 1000, now), false);
  assert.equal(isReferralFresh(now + 1000, now), false);
  assert.equal(isReferralFresh(Number.NaN, now), false);
});

test("storing and reading a code round-trips without a browser storage API", () => {
  // Node has no window.localStorage; the storage helpers swallow that, so the
  // URL capture still hands the code to the form and the read is simply empty.
  assert.equal(storeReferral("amb2026", Date.now()), "AMB2026");
  assert.equal(readStoredReferral(), "");
  assert.equal(captureReferralFromSearch("?ref=AMB2026"), "AMB2026");
  assert.equal(captureReferralFromSearch(""), "");
  clearStoredReferral();
});
