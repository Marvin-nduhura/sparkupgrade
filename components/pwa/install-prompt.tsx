"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HardHat, Download, X } from "lucide-react";
import {
  getCapturedInstallPrompt,
  isStandaloneDisplay,
  subscribeInstallPrompt,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa-install";

const DISMISS_KEY = "pwa-prompt-dismissed";
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

function wasRecentlyDismissed() {
  if (typeof window === "undefined") return false;
  const dismissedAt = localStorage.getItem(DISMISS_KEY);
  if (!dismissedAt) return false;
  return Date.now() - parseInt(dismissedAt, 10) < DISMISS_MS;
}

async function runNativeInstall(event: BeforeInstallPromptEvent | null) {
  if (event?.prompt) {
    await event.prompt();
    return event.userChoice;
  }
  const nav = navigator as Navigator & { install?: () => Promise<unknown> };
  if (typeof nav.install === "function") {
    await nav.install();
    return { outcome: "accepted" as const };
  }
  return null;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isStandaloneDisplay()) {
      setIsInstalled(true);
      return;
    }

    setDeferredPrompt(getCapturedInstallPrompt());
    if (wasRecentlyDismissed()) {
      setDismissed(true);
      return;
    }

    const unsub = subscribeInstallPrompt((e) => {
      setDeferredPrompt(e);
      setShow(true);
    });
    const onInstalled = () => {
      setIsInstalled(true);
      setShow(false);
      setDeferredPrompt(null);
    };
    window.addEventListener("appinstalled", onInstalled);

    const existing = getCapturedInstallPrompt();
    if (existing) setShow(true);

    return () => {
      unsub();
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    const result = await runNativeInstall(deferredPrompt);
    if (result?.outcome === "accepted") setIsInstalled(true);
    setShow(false);
    setDeferredPrompt(null);
    window.__pwaPrompt = undefined;
  };

  const handleDismiss = () => {
    setShow(false);
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  };

  if (isInstalled || dismissed || !show || !deferredPrompt) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-96 z-[60]"
        role="dialog"
        aria-label="Install BuildSpark"
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl p-4 relative overflow-hidden">
          <button
            onClick={handleDismiss}
            className="absolute top-3 right-3 p-1.5 hover:bg-muted rounded-lg transition-colors z-10"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-700 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg">
              <HardHat className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1 min-w-0 pr-6">
              <p className="font-bold text-sm">Install BuildSpark</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                Add it to your home screen for one-tap access.
              </p>
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleDismiss}
              className="flex-1 py-2 rounded-xl border border-border text-xs font-medium hover:bg-muted transition-colors"
            >
              Not now
            </button>
            <motion.button
              onClick={handleInstall}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex-1 py-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
            >
              <Download className="w-3.5 h-3.5" /> Install
            </motion.button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function usePwaInstall() {
  const [installed, setInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setInstalled(isStandaloneDisplay());
    setDeferredPrompt(getCapturedInstallPrompt());
    const unsub = subscribeInstallPrompt((e) => setDeferredPrompt(e));
    const onInstalled = () => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      unsub();
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    setBusy(true);
    try {
      const result = await runNativeInstall(deferredPrompt ?? getCapturedInstallPrompt());
      if (result?.outcome === "accepted") {
        setInstalled(true);
        setDeferredPrompt(null);
        window.__pwaPrompt = undefined;
      }
    } finally {
      setBusy(false);
    }
  };

  return { installed, deferredPrompt, busy, install };
}

export function PWAInstallButton({ className }: { className?: string }) {
  const { installed, busy, install } = usePwaInstall();

  if (installed) {
    return (
      <span className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-green-600 border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20 whitespace-nowrap">
        App installed
      </span>
    );
  }

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={install}
      disabled={busy}
      className={className || "btn-brand flex items-center justify-center gap-2 text-sm whitespace-nowrap"}
    >
      <Download className="w-4 h-4" />
      {busy ? "Installing…" : "Install App"}
    </motion.button>
  );
}

export function PWAInstallCard() {
  const { installed, busy, install } = usePwaInstall();

  if (installed) {
    return (
      <div className="rounded-2xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20 p-4">
        <p className="font-semibold text-sm">BuildSpark is installed</p>
        <p className="text-xs text-muted-foreground mt-1">Open it from your home screen or app list.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border p-4 space-y-3">
      <p className="font-semibold text-sm">Install BuildSpark</p>
      <p className="text-xs text-muted-foreground">Installs like an app on this phone or computer.</p>
      <button
        type="button"
        onClick={install}
        disabled={busy}
        className="btn-brand w-full text-sm flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4" />
        {busy ? "Installing…" : "Install App"}
      </button>
    </div>
  );
}
