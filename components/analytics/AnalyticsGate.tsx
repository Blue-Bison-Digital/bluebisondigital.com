"use client";

import { useEffect, useRef, useState } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import { PostHogInit } from "./PostHogInit";
import { ConsentBanner } from "./ConsentBanner";
import {
  CONSENT_CHANGED_EVENT,
  OPEN_CONSENT_EVENT,
  clearAnalyticsStorage,
  readConsent,
  readRegion,
  type Consent,
} from "./consent";
import { siteConfig } from "@/site.config";

/**
 * The single place GA4 and PostHog are mounted. Neither tool loads until this
 * decides it may (see consent.ts for the full flow):
 *
 *   outside EU/EEA/UK  -> both load, no banner (unchanged from before)
 *   EU, accepted       -> both load
 *   EU, declined       -> neither loads
 *   EU, no answer yet  -> neither loads, banner shows
 *
 * Everything happens after mount because the region cookie and the stored
 * choice only exist in the browser. That also keeps every page static.
 */
export function AnalyticsGate() {
  const [allowed, setAllowed] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  // Mirrors `allowed` for the event handler, which is bound once on mount.
  const allowedRef = useRef(false);

  useEffect(() => {
    const allow = (value: boolean) => {
      allowedRef.current = value;
      setAllowed(value);
    };

    const decide = (consent: Consent) => {
      if (readRegion() !== "eu") {
        allow(true);
        return;
      }
      allow(consent === "granted");
      setBannerOpen(consent === null);
    };

    decide(readConsent());

    const onChanged = (event: Event) => {
      const value = (event as CustomEvent<Consent>).detail;
      setBannerOpen(false);
      if (value === "granted") {
        allow(true);
        return;
      }
      // Withdrawn. If the tools already ran this page view, stop PostHog,
      // clear what both left behind, and reload so GA4's script is gone too.
      // If they never loaded, there's nothing to undo.
      const wasAllowed = allowedRef.current;
      allow(false);
      if (wasAllowed) {
        void import("posthog-js")
          .then(({ default: posthog }) => {
            if (posthog.__loaded) posthog.opt_out_capturing();
          })
          .finally(() => {
            clearAnalyticsStorage();
            window.location.reload();
          });
      }
    };
    const onOpen = () => setBannerOpen(true);

    window.addEventListener(CONSENT_CHANGED_EVENT, onChanged);
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen);
    return () => {
      window.removeEventListener(CONSENT_CHANGED_EVENT, onChanged);
      window.removeEventListener(OPEN_CONSENT_EVENT, onOpen);
    };
  }, []);

  return (
    <>
      {allowed && (
        <>
          <PostHogInit />
          <GoogleAnalytics gaId={siteConfig.GA4_MEASUREMENT_ID} />
        </>
      )}
      {bannerOpen && <ConsentBanner />}
    </>
  );
}
