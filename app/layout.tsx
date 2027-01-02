import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "sonner";
import { QueryProvider } from "@/components/providers/query-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { AppInstallProvider, InstallAppBanner } from "@/components/pwa/app-install";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { AppleSplashLinks } from "@/components/pwa/apple-splash";
import { LaunchSplash } from "@/components/pwa/launch-splash";

export const metadata: Metadata = {
  title: {
    default: "BuildSpark – Spark Construction Limited",
    template: "%s | BuildSpark",
  },
  description:
    "BuildSpark is the all-in-one construction site management platform for Spark Construction Limited. Manage projects, finances, inventory, and teams with ease.",
  keywords: ["construction management", "site manager", "inventory", "finance", "Uganda"],
  authors: [{ name: "Spark Construction Limited" }],
  creator: "Spark Construction Limited",
  applicationName: "BuildSpark",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BuildSpark",
  },
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
    ],
    shortcut: "/favicon-32x32.png",
  },
  formatDetection: { telephone: false },
  other: {
    "mobile-web-app-capable": "yes",
    "msapplication-TileColor": "#f97316",
    "msapplication-config": "/browserconfig.xml",
  },
  openGraph: {
    type: "website",
    siteName: "BuildSpark",
    title: "BuildSpark – Spark Construction Limited",
    description: "All-in-one construction management platform",
  },
};

export const viewport: Viewport = {
  themeColor: "#f97316",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Poppins:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="apple-touch-fullscreen" content="yes" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
        <link rel="apple-touch-icon" sizes="167x167" href="/icons/apple-touch-icon-167.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/apple-touch-icon-152.png" />
        <link rel="apple-touch-icon" sizes="120x120" href="/icons/apple-touch-icon-120.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="BuildSpark" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <AppleSplashLinks />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__bsInstallEvent=e;});})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <AuthProvider>
          <QueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange={false}
            >
              <LaunchSplash />
              <AppInstallProvider>
                {children}
                <RegisterServiceWorker />
                <InstallAppBanner />
              </AppInstallProvider>
              <Toaster
                position="top-right"
                richColors
                expand
                toastOptions={{ style: { borderRadius: "12px" } }}
              />
            </ThemeProvider>
          </QueryProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
