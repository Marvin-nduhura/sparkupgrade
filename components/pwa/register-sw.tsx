"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js on every page load.
 * next-pwa's auto-register is sometimes dropped from standalone builds;
 * doing it here guarantees Chrome marks the site as PWA-installable.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (window.location.protocol !== "https:") return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
          }
          reg.update().catch(() => {});
        })
        .catch((err) => console.warn("SW registration failed:", err));
    };

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }, []);

  return null;
}

// Alias kept for any existing imports
export { RegisterServiceWorker as ServiceWorkerRegistrar };
