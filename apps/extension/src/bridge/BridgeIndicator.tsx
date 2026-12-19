import { useEffect, useState } from "react";

import { currentStatus, statusChannel, type BridgeStatus } from "./status";

const unknown: BridgeStatus = { state: "Unknown" };
const colors = {
  Unknown: "#9299a2",
  Connecting: "#9299a2",
  Connected: "#11FF00",
  Disconnected: "#ef4444",
  Error: "#ef4444",
};

export function BridgeIndicator() {
  const [status, setStatus] = useState<BridgeStatus>(unknown);

  useEffect(() => {
    let viewer: chrome.runtime.Port | undefined;
    let retry: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;

    function reset() {
      clearTimeout(retry);
      clearTimeout(expiry);
      viewer?.disconnect();
      viewer = undefined;
    }

    function observe() {
      reset();
      setStatus(unknown);
      if (document.hidden) return;
      const port = chrome.runtime.connect({ name: statusChannel });
      viewer = port;
      port.onMessage.addListener((value: BridgeStatus) => {
        if (viewer !== port) return;
        clearTimeout(expiry);
        setStatus(currentStatus(value));
        if (value.expiresAt) {
          expiry = setTimeout(() => setStatus(unknown), Math.max(0, value.expiresAt - Date.now()));
        }
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        if (viewer !== port) return;
        setStatus(unknown);
        retry = setTimeout(observe, 1500);
      });
    }

    observe();
    document.addEventListener("visibilitychange", observe);
    return () => {
      document.removeEventListener("visibilitychange", observe);
      reset();
    };
  }, []);

  const { state, reason, profile } = currentStatus(status);
  return (
    <span
      role="status"
      aria-label="Local Helper"
      title={[reason, profile && `Profile ${profile}`].filter(Boolean).join(" · ")}
      className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
      <span
        aria-hidden="true"
        className="size-2 rounded-full border border-black/25"
        style={{ backgroundColor: colors[state] }}
      />
      {state}
      {profile && (
        <span className="hidden font-mono text-[10px] md:inline">{profile.slice(0, 8)}</span>
      )}
    </span>
  );
}
