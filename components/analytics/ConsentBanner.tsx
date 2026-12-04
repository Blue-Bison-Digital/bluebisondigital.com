"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { writeConsent } from "./consent";
import styles from "./ConsentBanner.module.css";

/**
 * Cookie consent for EU/EEA/UK visitors only; AnalyticsGate decides whether
 * this renders at all.
 *
 * Accept and Decline carry equal weight on purpose. EU regulators treat a
 * visually demoted "reject" as a dark pattern, so neither button is primary.
 *
 * Non-modal: it sits fixed at the bottom without trapping focus or blocking
 * the page, and it mounts after hydration, so it causes no layout shift.
 */
export function ConsentBanner() {
  const headingRef = useRef<HTMLParagraphElement>(null);

  // When reopened from the footer link, move focus here so keyboard and
  // screen-reader users land on the choice they just asked for.
  useEffect(() => {
    if (document.activeElement?.hasAttribute("data-consent-settings")) {
      headingRef.current?.focus();
    }
  }, []);

  return (
    <section
      className={styles.banner}
      aria-labelledby="consent-title"
      aria-describedby="consent-body"
    >
      <div className={styles.text}>
        <p id="consent-title" className={styles.title} ref={headingRef} tabIndex={-1}>
          Cookies
        </p>
        <p id="consent-body" className={styles.body}>
          With your OK, we use analytics cookies and session recordings to see
          how people use this site. Nothing loads unless you accept.{" "}
          <Link className={styles.link} href="/privacy">
            Privacy policy
          </Link>
        </p>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          onClick={() => writeConsent("denied")}
        >
          Decline
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => writeConsent("granted")}
        >
          Accept
        </button>
      </div>
    </section>
  );
}
