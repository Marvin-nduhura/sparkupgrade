"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, HardHat, Share, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  captureInstallEvent,
  clearCapturedInstallEvent,
  detectPlatform,
  getCapturedInstallEvent,
  isStandalone,
  platformHelp,
  triggerNativeInstall,
  type BeforeInstallPromptEvent,
  type InstallPlatform,
} from "@/lib/app-install";

const DISMISS_KEY = "bs-install-banner-dismissed";
const DISMISS_MS = 5 * 24 * 60 * 60 * 1000;

function recentlyDismissed() {
  try {
    const at = localStorage.getItem(DISMISS_KEY);
    if (!at) return false;
    return Date.now() - Number(at) < DISMISS_MS;
  } catch {
    return false;
  }
}

export function AppInstallProvider({ children }: { children?: React.ReactNode }) {
  useEffect(() => {
    const onPrompt = (event: Event) => {
      captureInstallEvent(event);
      window.dispatchEvent(new Event("bs-install-ready"));
    };
    const existing = getCapturedInstallEvent();
    if (existing) window.dispatchEvent(new Event("bs-install-ready"));

    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  return <>{children}</>;
}

function useAppInstall() {
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<InstallPlatform>("other");
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const canNavigatorInstall =
    typeof navigator !== "undefined" && typeof navigator.install === "function";

  useEffect(() => {
    setInstalled(isStandalone());
    setPlatform(detectPlatform());
    setEvent(getCapturedInstallEvent());

    const sync = () => setEvent(getCapturedInstallEvent());
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
      clearCapturedInstallEvent();
    };
    window.addEventListener("bs-install-ready", sync);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("bs-install-ready", sync);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (installed) return;
    setBusy(true);
    try {
      const result = await triggerNativeInstall(event);
      if (result.reason === "apk") {
        toast.success("Download started. Open BuildSpark.apk to install it.");
        return;
      }
      if (result.ok) {
        setInstalled(true);
        setEvent(null);
        toast.success("BuildSpark is installing on this device.");
        return;
      }
      if (result.reason === "dismissed") return;
      setHelpOpen(true);
    } finally {
      setBusy(false);
    }
  }, [event, installed]);

  return {
    installed,
    platform,
    event,
    busy,
    helpOpen,
    setHelpOpen,
    canNavigatorInstall,
    canPrompt: Boolean(event) || canNavigatorInstall,
    install,
  };
}

function HelpSheet({
  platform,
  onClose,
  dark,
}: {
  platform: InstallPlatform;
  onClose: () => void;
  dark?: boolean;
}) {
  const help = platformHelp(platform);
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-4">
      <button className="absolute inset-0 bg-black/50" onClick={onClose} aria-label="Close" />
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        className={cn(
          "relative w-full max-w-md rounded-2xl p-5 shadow-2xl",
          dark ? "bg-slate-900 text-white border border-white/10" : "bg-card border border-border"
        )}
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-orange-500 flex items-center justify-center flex-shrink-0">
            {platform.startsWith("ios") ? (
              <Share className="w-5 h-5 text-white" />
            ) : (
              <Download className="w-5 h-5 text-white" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{help.title}</p>
            <ol className="mt-2 space-y-1.5 text-sm text-muted-foreground list-decimal pl-4">
              {help.steps.map((step) => (
                <li key={step} className={dark ? "text-slate-300" : undefined}>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold"
        >
          Done
        </button>
      </motion.div>
    </div>
  );
}

export function InstallAppButton({
  className,
  dark,
  label = "Install app",
}: {
  className?: string;
  dark?: boolean;
  label?: string;
}) {
  const { installed, platform, busy, helpOpen, setHelpOpen, install } = useAppInstall();

  if (installed) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold",
          dark
            ? "text-emerald-300 border border-emerald-500/30"
            : "text-green-600 border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20",
          className
        )}
      >
        App installed
      </span>
    );
  }

  return (
    <>
      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={install}
        disabled={busy}
        className={
          className ||
          (dark
            ? "w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white bg-white/10 border border-white/15"
            : "btn-brand flex items-center justify-center gap-2 text-sm whitespace-nowrap")
        }
      >
        <Download className="w-4 h-4" />
        {busy ? "Downloading…" : platform === "android" ? "Download Android app" : label}
      </motion.button>
      <AnimatePresence>
        {helpOpen && (
          <HelpSheet platform={platform} onClose={() => setHelpOpen(false)} dark={dark} />
        )}
      </AnimatePresence>
    </>
  );
}

export function InstallAppCard() {
  const { installed } = useAppInstall();
  if (installed) {
    return (
      <div className="rounded-2xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20 p-4">
        <p className="font-semibold text-sm">BuildSpark is installed</p>
        <p className="text-xs text-muted-foreground mt-1">
          Open it from your home screen, app list, Start menu, or Dock.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border p-4 space-y-3">
      <p className="font-semibold text-sm">Install as an application</p>
        <p className="text-xs text-muted-foreground">
          On Android this downloads BuildSpark.apk. Open the file and tap Install to put it in your app list.
        </p>
      <InstallAppButton className="btn-brand w-full text-sm flex items-center justify-center gap-2" />
    </div>
  );
}

export function InstallAppBanner() {
  const { installed, platform, event, canNavigatorInstall, busy, helpOpen, setHelpOpen, install } =
    useAppInstall();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (installed || recentlyDismissed()) {
      setHidden(true);
      return;
    }
    if (platform === "android" || event || canNavigatorInstall) {
      setHidden(false);
      return;
    }
    if (platform.startsWith("ios")) {
      const t = window.setTimeout(() => setHidden(false), 1200);
      return () => window.clearTimeout(t);
    }
  }, [installed, event, canNavigatorInstall, platform]);

  if (installed || hidden) return null;

  return (
    <>
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-96 z-[60]"
        role="dialog"
        aria-label="Install BuildSpark"
      >
        <div className="bg-card border border-border rounded-2xl shadow-2xl p-4 relative">
          <button
            onClick={() => {
              setHidden(true);
              try {
                localStorage.setItem(DISMISS_KEY, String(Date.now()));
              } catch {
                /* ignore */
              }
            }}
            className="absolute top-3 right-3 p-1.5 hover:bg-muted rounded-lg"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-700 rounded-2xl flex items-center justify-center flex-shrink-0">
              <HardHat className="w-6 h-6 text-white" />
            </div>
            <div className="pr-6">
              <p className="font-bold text-sm">Install BuildSpark</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {platform === "android"
                  ? "Downloads the Android app. Open the file to install it."
                  : "Install it as an app on this phone or computer."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={install}
            disabled={busy}
            className="mt-3 w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {busy ? "Downloading…" : platform === "android" ? "Download app" : "Install"}
          </button>
        </div>
      </motion.div>
      <AnimatePresence>
        {helpOpen && <HelpSheet platform={platform} onClose={() => setHelpOpen(false)} />}
      </AnimatePresence>
    </>
  );
}
