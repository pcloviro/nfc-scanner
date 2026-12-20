import { useEffect } from "react";

// Keeps the screen awake while active (re-acquired when the tab becomes visible again)
export const useWakeLock = (active) => {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock = null;
    const acquire = () => navigator.wakeLock.request("screen").then((l) => { lock = l; }).catch(() => {});
    const onVis = () => document.visibilityState === "visible" && acquire();
    acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); lock?.release().catch(() => {}); };
  }, [active]);
};
