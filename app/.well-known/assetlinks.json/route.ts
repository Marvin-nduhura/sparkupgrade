import { NextResponse } from "next/server";

const ASSET_LINKS = [
  {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "ug.co.sparkconst.buildspark",
      sha256_cert_fingerprints: [
        "9A:E7:D9:66:FA:21:5C:57:CC:E7:78:DF:45:C4:84:84:1D:12:24:5F:8A:C7:E7:74:62:E5:89:96:F8:AF:98:D4",
      ],
    },
  },
];

export function GET() {
  return NextResponse.json(ASSET_LINKS, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}
