export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export const ANDROID_APK_URL = "/api/app/android";

export type InstallPlatform =
  | "standalone"
  | "ios-safari"
  | "ios-other"
  | "android"
  | "desktop-chromium"
  | "desktop-safari"
  | "other";

declare global {
  interface Window {
    __bsInstallEvent?: BeforeInstallPromptEvent;
  }
  interface Navigator {
    install?: (options?: { manifest?: string; manifestId?: string }) => Promise<unknown>;
  }
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const display = window.matchMedia(
    "(display-mode: standalone), (display-mode: fullscreen), (display-mode: window-controls-overlay), (display-mode: minimal-ui)"
  ).matches;
  const ios = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return display || ios;
}

export function detectPlatform(): InstallPlatform {
  if (typeof navigator === "undefined") return "other";
  if (isStandalone()) return "standalone";

  const ua = navigator.userAgent || "";
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const ios = /iPhone|iPod|iPad/i.test(ua) || iPadOs;
  const android = /Android/i.test(ua);
  const chrome = /Chrome|Chromium|CriOS|EdgA|Edg\/|OPR|SamsungBrowser/i.test(ua);
  const safari = /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/i.test(ua);

  if (ios && safari) return "ios-safari";
  if (ios) return "ios-other";
  if (android) return "android";
  if (chrome) return "desktop-chromium";
  if (safari) return "desktop-safari";
  return "other";
}

export function captureInstallEvent(event: Event) {
  event.preventDefault();
  window.__bsInstallEvent = event as BeforeInstallPromptEvent;
}

export function getCapturedInstallEvent(): BeforeInstallPromptEvent | null {
  if (typeof window === "undefined") return null;
  return window.__bsInstallEvent ?? null;
}

export function clearCapturedInstallEvent() {
  if (typeof window === "undefined") return;
  window.__bsInstallEvent = undefined;
}

/**
 * Triggers the OS/browser install dialog.
 * Chromium: navigator.install() or the captured beforeinstallprompt event.
 * iOS/Safari: no public install API — caller must show Add to Home Screen / Add to Dock.
 */
export function startAndroidApkDownload() {
  window.location.assign(ANDROID_APK_URL);
}

export async function triggerNativeInstall(
  event: BeforeInstallPromptEvent | null = getCapturedInstallEvent()
): Promise<{ ok: boolean; reason: "installed" | "dismissed" | "apk" | "unsupported" | "error"; error?: string }> {
  try {
    if (detectPlatform() === "android") {
      startAndroidApkDownload();
      return { ok: true, reason: "apk" };
    }

    if (typeof navigator.install === "function") {
      await navigator.install();
      return { ok: true, reason: "installed" };
    }

    if (event?.prompt) {
      await event.prompt();
      const choice = await event.userChoice;
      clearCapturedInstallEvent();
      return choice.outcome === "accepted"
        ? { ok: true, reason: "installed" }
        : { ok: false, reason: "dismissed" };
    }

    return { ok: false, reason: "unsupported" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Install failed";
    return { ok: false, reason: "error", error: message };
  }
}

export function platformHelp(platform: InstallPlatform): { title: string; steps: string[] } {
  switch (platform) {
    case "ios-safari":
      return {
        title: "Add to Home Screen",
        steps: [
          "Tap the Share button in Safari (square with an arrow).",
          "Scroll and tap Add to Home Screen.",
          "Tap Add. BuildSpark then appears on your home screen like an app.",
        ],
      };
    case "ios-other":
      return {
        title: "Open in Safari",
        steps: [
          "iPhone only installs web apps from Safari.",
          "Tap the menu and choose Open in Safari.",
          "Then tap Share → Add to Home Screen → Add.",
        ],
      };
    case "android":
      return {
        title: "Install the downloaded app",
        steps: [
          "Open the BuildSpark.apk download.",
          "If Android asks, allow this browser to install unknown apps, then tap Install.",
        ],
      };
    case "desktop-chromium":
      return {
        title: "Install on this computer",
        steps: [
          "Click the install icon in the address bar, or open the browser menu.",
          "Choose Install BuildSpark / Install app.",
          "The app opens in its own window and appears in your app list / Start menu.",
        ],
      };
    case "desktop-safari":
      return {
        title: "Add to Dock",
        steps: [
          "In Safari, open the File menu.",
          "Choose Add to Dock.",
          "BuildSpark then launches like a Mac app.",
        ],
      };
    default:
      return {
        title: "Install BuildSpark",
        steps: [
          "Open this site in Chrome or Edge (phones: Chrome; iPhone: Safari).",
          "Use the browser menu and choose Install app or Add to Home Screen.",
        ],
      };
  }
}
