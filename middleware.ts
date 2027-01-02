import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { roleRedirect } from "@/lib/rbac";

// Paths that never need auth
const PUBLIC_PATHS = [
  "/login", "/api/auth", "/api/pesapal/ipn", "/api/app",
  "/_next", "/icons", "/screenshots", "/splash", "/uploads", "/downloads",
  "/.well-known",
  "/manifest.json", "/manifest.webmanifest", "/sw.js", "/workbox-", "/favicon",
  "/offline.html", "/browserconfig.xml",
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow public paths
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Get JWT token — works with both secure and non-secure cookies
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
    // NextAuth v5 uses different cookie names
    cookieName: process.env.NODE_ENV === "production"
      ? "__Secure-authjs.session-token"
      : "authjs.session-token",
    secureCookie: process.env.NODE_ENV === "production",
  });

  // Not authenticated — send to login
  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = token.role as string;

  if (pathname.startsWith("/dashboard")) {
    const dest = roleRedirect(role, pathname);
    if (dest && dest !== pathname) {
      return NextResponse.redirect(new URL(dest, req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|favicon-|icons/|screenshots/|splash/|uploads/|downloads/|manifest.json|manifest.webmanifest|offline.html|browserconfig.xml|sw.js|workbox-|\\.well-known/).+)",
  ],
};
