export type InstallKind =
  | "chromium"
  | "ios-safari"
  | "ios-other"
  | "macos-safari"
  | "firefox"
  | "in-app"
  | "other";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __pwaPrompt?: BeforeInstallPromptEvent;
  }
}

export function getCapturedInstallPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === "undefined") return null;
  return window.__pwaPrompt ?? null;
}

export function subscribeInstallPrompt(cb: (e: BeforeInstallPromptEvent) => void) {
  if (typeof window === "undefined") return () => {};
  const existing = getCapturedInstallPrompt();
  if (existing) cb(existing);

  const onReady = () => {
    const next = getCapturedInstallPrompt();
    if (next) cb(next);
  };
  const onEvent = (e: Event) => {
    window.__pwaPrompt = e as BeforeInstallPromptEvent;
    cb(window.__pwaPrompt);
  };

  window.addEventListener("pwa-ready", onReady);
  window.addEventListener("beforeinstallprompt", onEvent);
  return () => {
    window.removeEventListener("pwa-ready", onReady);
    window.removeEventListener("beforeinstallprompt", onEvent);
  };
}

export function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia("(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)").matches;
  const ios = typeof navigator !== "undefined" && (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return mq || ios;
}

export function detectInstallKind(): InstallKind {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent || "";
  const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const ios = /iPhone|iPod|iPad/i.test(ua) || iPadOs;
  const inApp = /FBAN|FBAV|Instagram|Line\/|Twitter|WhatsApp|Snapchat|TikTok|Bytedance|Pinterest|LinkedInApp|GSA\/|wv\)|WebView/i.test(ua);
  if (inApp) return "in-app";
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Chromium|Android/i.test(ua);
  const isMacSafari = /Macintosh/i.test(ua) && isSafari && !iPadOs;
  if (ios && isSafari) return "ios-safari";
  if (ios) return "ios-other";
  if (isMacSafari) return "macos-safari";
  if (/Firefox/i.test(ua) && !/Seamonkey/i.test(ua)) return "firefox";
  if (/Chrome|Chromium|Edg|OPR|SamsungBrowser/i.test(ua)) return "chromium";
  return "other";
}

export function installInstructions(kind: InstallKind) {
  switch (kind) {
    case "ios-safari":
      return {
        title: "Add to Home Screen",
        steps: [
          "Tap the Share button at the bottom of Safari.",
          "Scroll and tap Add to Home Screen.",
          "Tap Add. BuildSpark then opens like an app.",
        ],
      };
    case "ios-other":
      return {
        title: "Open in Safari to install",
        steps: [
          "iPhone cannot install from Chrome, Firefox, or in-app browsers.",
          "Copy this link and open it in Safari.",
          "Then tap Share → Add to Home Screen → Add.",
        ],
      };
    case "in-app":
      return {
        title: "Open in your browser",
        steps: [
          "This in-app browser cannot install apps.",
          "Tap the menu and choose Open in Chrome or Open in Safari.",
          "Then use Install app or Add to Home Screen.",
        ],
      };
    case "macos-safari":
      return {
        title: "Add to Dock",
        steps: [
          "In Safari, open the File menu.",
          "Choose Add to Dock (or Share → Add to Dock).",
          "BuildSpark then opens like a Mac app.",
        ],
      };
    case "firefox":
      return {
        title: "Install from Firefox",
        steps: [
          "On Android: tap the menu (⋮) → Install or Add to Home screen.",
          "On desktop Firefox, use the address-bar app icon if shown, or Chrome/Edge for the most reliable install.",
        ],
      };
    case "chromium":
      return {
        title: "Install BuildSpark",
        steps: [
          "Use Install app when it appears, or open the browser menu.",
          "Android: menu → Install app / Add to Home screen.",
          "Windows, Linux, ChromeOS: menu → Install BuildSpark… or the install icon in the address bar.",
        ],
      };
    default:
      return {
        title: "Install this app",
        steps: [
          "Open BuildSpark in Chrome, Edge, or Safari.",
          "Use the browser menu and choose Install app or Add to Home Screen.",
        ],
      };
  }
}
