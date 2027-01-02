export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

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
 * Installs BuildSpark as a PWA on the current origin (buildspark.site).
 * Do not download the old Fly.io APK — it is hardcoded to sparkupgrade.fly.dev.
 */
export async function triggerNativeInstall(
  event: BeforeInstallPromptEvent | null = getCapturedInstallEvent()
): Promise<{ ok: boolean; reason: "installed" | "dismissed" | "unsupported" | "error"; error?: string }> {
  try {
    if (event?.prompt) {
      await event.prompt();
      const choice = await event.userChoice;
      clearCapturedInstallEvent();
      return choice.outcome === "accepted"
        ? { ok: true, reason: "installed" }
        : { ok: false, reason: "dismissed" };
    }

    if (typeof navigator.install === "function") {
      await navigator.install();
      return { ok: true, reason: "installed" };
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
          "Stay on https://buildspark.site in Safari.",
          "Tap the Share button (square with an arrow).",
          "Scroll and tap Add to Home Screen, then Add.",
        ],
      };
    case "ios-other":
      return {
        title: "Open in Safari",
        steps: [
          "iPhone only installs web apps from Safari.",
          "Open https://buildspark.site in Safari (not Chrome).",
          "Tap Share → Add to Home Screen → Add.",
        ],
      };
    case "android":
      return {
        title: "Install on this phone",
        steps: [
          "Uninstall any old BuildSpark app that opens sparkupgrade.fly.dev.",
          "Open https://buildspark.site in Chrome.",
          "Tap the browser menu (three dots) → Install app / Add to Home screen → Install.",
        ],
      };
    case "desktop-chromium":
      return {
        title: "Install on this computer",
        steps: [
          "Use https://buildspark.site in Chrome or Edge.",
          "Click the install icon in the address bar, or the browser menu.",
          "Choose Install BuildSpark.",
        ],
      };
    case "desktop-safari":
      return {
        title: "Add to Dock",
        steps: [
          "Open https://buildspark.site in Safari.",
          "Open the File menu and choose Add to Dock.",
        ],
      };
    default:
      return {
        title: "Install BuildSpark",
        steps: [
          "Open https://buildspark.site in Chrome (Android/PC) or Safari (iPhone).",
          "Use the browser menu and choose Install app or Add to Home Screen.",
        ],
      };
  }
}
