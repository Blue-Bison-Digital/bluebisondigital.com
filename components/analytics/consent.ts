/**
 * Shared consent plumbing for the EU-only cookie banner.
 *
 * How the pieces fit:
 *   middleware.ts       tags every page response with REGION_COOKIE ("eu" or
 *                       "other") from Vercel's geo-IP country.
 *   AnalyticsGate.tsx   reads the region + the stored choice and decides
 *                       whether GA4 and PostHog load at all.
 *   ConsentBanner.tsx   asks EU visitors, and only EU visitors.
 *
 * Visitors outside the EU/EEA/UK get the site exactly as before: both tools
 * load on first paint, no banner. EU visitors get nothing loaded until they
 * accept, and nothing at all if they decline or never answer.
 */

/** EU 27 + EEA (IS, LI, NO) + UK. ISO 3166-1 alpha-2, as Vercel reports it. */
export const CONSENT_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE",
  "IS", "LI", "NO",
  "GB",
]);

/**
 * Set by middleware, read by the client. Holds only "eu" or "other", no
 * identifier, and exists solely to decide whether to ask for consent, which
 * keeps it in the strictly-necessary bucket.
 */
export const REGION_COOKIE = "bbd_region";

/** The visitor's answer. localStorage, so it never travels to the server. */
export const CONSENT_KEY = "bbd_consent";

/** Fired by the footer "Cookie settings" link to reopen the banner. */
export const OPEN_CONSENT_EVENT = "bbd:open-consent";

/** Fired whenever the stored choice changes, so the gate can react. */
export const CONSENT_CHANGED_EVENT = "bbd:consent-changed";

export type Consent = "granted" | "denied" | null;

export function readRegion(): "eu" | "other" {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${REGION_COOKIE}=([^;]*)`),
  );
  // No cookie means middleware didn't run (local dev without the override).
  // Treat that as outside the EU, which matches what the site did before.
  return match?.[1] === "eu" ? "eu" : "other";
}

export function readConsent(): Consent {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    // Storage blocked (some private modes). No stored answer means no
    // collection for EU visitors, which is the safe direction.
    return null;
  }
}

export function writeConsent(value: "granted" | "denied") {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Can't persist. The choice still applies for this page view.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: value }));
}

/**
 * Best-effort removal of what GA4 and PostHog leave behind, used when an EU
 * visitor withdraws consent they gave earlier. Cookies are expired on the
 * current host and the apex domain, since GA4 writes to the apex.
 */
export function clearAnalyticsStorage() {
  const host = window.location.hostname;
  const apex = host.split(".").slice(-2).join(".");
  for (const pair of document.cookie.split("; ")) {
    const name = pair.split("=")[0];
    if (!/^(_ga|_gid|_gat|ph_)/.test(name)) continue;
    for (const domain of ["", `; domain=${host}`, `; domain=.${apex}`]) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("ph_")) window.localStorage.removeItem(key);
    }
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith("ph_")) window.sessionStorage.removeItem(key);
    }
  } catch {
    // Storage blocked; nothing to clear.
  }
}
