"use client";

import { useEffect, useState } from "react";
import { OPEN_CONSENT_EVENT, readRegion } from "./consent";

/**
 * Footer "Cookie settings" link. Withdrawing consent has to be as easy as
 * giving it, so EU visitors always have a way back to the banner. Everyone
 * else never sees this, since there's no banner for them to reopen.
 */
export function ConsentSettingsLink({ className }: { className?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    setShow(readRegion() === "eu");
  }, []);

  if (!show) return null;

  return (
    <button
      type="button"
      className={className}
      data-consent-settings=""
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
    >
      Cookie settings
    </button>
  );
}
