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

export const ANDROID_APK_URL = "/api/app/android";

declare global {
  interface Window {
    __bsInstallEvent?: BeforeInstallPromptEvent;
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

export function startAndroidApkDownload() {
  window.location.assign(ANDROID_APK_URL);
}

export async function triggerNativeInstall(): Promise<{
  ok: boolean;
  reason: "apk" | "error";
  error?: string;
}> {
  try {
    startAndroidApkDownload();
    return { ok: true, reason: "apk" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Download failed";
    return { ok: false, reason: "error", error: message };
  }
}
