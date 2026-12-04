import { NextResponse, type NextRequest } from "next/server";
import { geolocation } from "@vercel/functions";
import { CONSENT_COUNTRIES, REGION_COOKIE } from "@/components/analytics/consent";

/**
 * Tags each page response with the visitor's consent region so the client
 * knows whether to ask before loading analytics. See components/analytics/
 * consent.ts for the whole flow.
 *
 * Pages stay static: this only reads a header Vercel's edge already set and
 * writes one cookie, so it adds no origin work and doesn't opt any route into
 * dynamic rendering. (Next 15 removed request.geo; geolocation() reads the
 * same x-vercel-ip-country header.)
 *
 * Geo-IP is approximate. VPN users and mislocated IPs get the wrong
 * experience in either direction, and that's accepted rather than engineered
 * around.
 *
 * Testing: outside production, ?geo=eu or ?geo=other forces the region, so
 * a preview deployment can be checked from the US. Production ignores it.
 */
export function middleware(request: NextRequest) {
  const existing = request.cookies.get(REGION_COOKIE)?.value;
  const isProduction = process.env.VERCEL_ENV === "production";
  const override = isProduction ? null : request.nextUrl.searchParams.get("geo");

  let region: string;
  if (override === "eu" || override === "other") {
    region = override;
  } else if (!isProduction && (existing === "eu" || existing === "other")) {
    // Keep a forced region for the rest of the preview session instead of
    // flipping back on the next navigation.
    region = existing;
  } else {
    const country = geolocation(request).country;
    region = country && CONSENT_COUNTRIES.has(country) ? "eu" : "other";
  }

  const response = NextResponse.next();
  if (existing !== region) {
    // Session cookie: re-derived every visit, so a traveller isn't stuck with
    // last trip's answer. Not HttpOnly because the client has to read it.
    response.cookies.set(REGION_COOKIE, region, {
      path: "/",
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
  }
  return response;
}

export const config = {
  // Pages only. Skip Next internals, metadata routes and anything with a file
  // extension (images, fonts, robots.txt, sitemap.xml).
  matcher: ["/((?!_next/|api/|.*\\..*).*)"],
};
