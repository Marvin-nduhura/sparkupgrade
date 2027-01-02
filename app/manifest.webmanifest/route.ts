import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function appOrigin(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "buildspark.site")
    .split(",")[0]
    .trim();
  const proto = (req.headers.get("x-forwarded-proto") || "https").split(",")[0].trim();
  return `${proto}://${host}`;
}

export function GET(req: NextRequest) {
  const origin = appOrigin(req);
  const manifest = {
    id: `${origin}/`,
    name: "BuildSpark",
    short_name: "BuildSpark",
    description:
      "Construction site management for Spark Construction Limited. Projects, finances, inventory, and teams.",
    start_url: `${origin}/login`,
    scope: `${origin}/`,
    display: "standalone",
    orientation: "any",
    background_color: "#f97316",
    theme_color: "#f97316",
    lang: "en",
    dir: "ltr",
    prefer_related_applications: false,
    categories: ["business", "productivity"],
    icons: [
      { src: `${origin}/icons/icon-192x192.png?v=3`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${origin}/icons/icon-512x512.png?v=3`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${origin}/icons/maskable-192x192.png?v=3`, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: `${origin}/icons/maskable-512x512.png?v=3`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      {
        src: `${origin}/screenshots/mobile.png`,
        sizes: "1080x1920",
        type: "image/png",
        form_factor: "narrow",
        label: "BuildSpark on a phone",
      },
      {
        src: `${origin}/screenshots/desktop.png`,
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
        label: "BuildSpark on desktop",
      },
    ],
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    handle_links: "preferred",
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-cache, must-revalidate",
    },
  });
}
