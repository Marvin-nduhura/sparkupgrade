import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * The old APK was a TWA hardcoded to https://sparkupgrade.fly.dev.
 * Redirect to the live site so phones install the PWA from buildspark.site.
 */
export function GET(req: NextRequest) {
  const url = new URL("/login", req.url);
  url.searchParams.set("install", "1");
  return NextResponse.redirect(url, 302);
}
