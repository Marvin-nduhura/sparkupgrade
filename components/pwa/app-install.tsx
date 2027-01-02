"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Download, HardHat, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  captureInstallEvent,
  clearCapturedInstallEvent,
  detectPlatform,
  isStandalone,
  triggerNativeInstall,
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
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  return <>{children}</>;
}

function useAppInstall() {
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<InstallPlatform>("other");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setPlatform(detectPlatform());
    const onInstalled = () => {
      setInstalled(true);
      clearCapturedInstallEvent();
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const install = useCallback(async () => {
    if (installed) return;
    setBusy(true);
    try {
      const result = await triggerNativeInstall();
      if (result.ok) {
        toast.success("Download started. Open BuildSpark.apk to install.");
        return;
      }
      toast.error(result.error || "Download failed");
    } finally {
      setBusy(false);
    }
  }, [installed]);

  return { installed, platform, busy, install };
}

export function InstallAppButton({
  className,
  dark,
  label = "Download Android app",
}: {
  className?: string;
  dark?: boolean;
  label?: string;
}) {
  const { installed, busy, install } = useAppInstall();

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
      {busy ? "Downloading…" : label}
    </motion.button>
  );
}

export function InstallAppCard() {
  const { installed } = useAppInstall();
  if (installed) {
    return (
      <div className="rounded-2xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20 p-4">
        <p className="font-semibold text-sm">BuildSpark is installed</p>
        <p className="text-xs text-muted-foreground mt-1">
          Open it from your home screen or app list.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border p-4 space-y-3">
      <p className="font-semibold text-sm">Android app</p>
      <p className="text-xs text-muted-foreground">Download BuildSpark.apk and install it.</p>
      <InstallAppButton className="btn-brand w-full text-sm flex items-center justify-center gap-2" />
    </div>
  );
}

export function InstallAppBanner() {
  const { installed, busy, install } = useAppInstall();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (installed || recentlyDismissed()) {
      setHidden(true);
      return;
    }
    setHidden(false);
  }, [installed]);

  if (installed || hidden) return null;

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-96 z-[60]"
      role="dialog"
      aria-label="Download BuildSpark"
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
            <p className="font-bold text-sm">Get the Android app</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Download BuildSpark.apk and open the file to install.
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
          {busy ? "Downloading…" : "Download APK"}
        </button>
      </div>
    </motion.div>
  );
}
