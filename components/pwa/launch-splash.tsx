"use client";

import { useEffect, useState } from "react";

export function LaunchSplash() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const hide = () => setVisible(false);
    if (document.readyState === "complete") {
      const t = window.setTimeout(hide, 180);
      return () => window.clearTimeout(t);
    }
    window.addEventListener("load", hide, { once: true });
    const fallback = window.setTimeout(hide, 900);
    return () => {
      window.removeEventListener("load", hide);
      window.clearTimeout(fallback);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center"
      style={{ background: "#f97316" }}
      aria-hidden
    >
      <img
        src="/icons/icon-192x192.png"
        alt=""
        width={72}
        height={72}
        className="w-[72px] h-[72px] rounded-2xl shadow-lg"
      />
    </div>
  );
}
