import { useEffect, useState } from "react";

import { statusChannel, type BridgeStatus } from "./status";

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
    function reset() {
      viewer?.disconnect();
      viewer = undefined;
    }

    function observe() {
      reset();
      setStatus(unknown);
      if (document.hidden) return;
      let port: chrome.runtime.Port;
      try {
        port = chrome.runtime.connect({ name: statusChannel });
      } catch {
        setStatus({ state: "Disconnected", reason: "Reload this EchoTab page" });
        return;
      }
      viewer = port;
      port.onMessage.addListener((value: BridgeStatus) => {
        if (viewer === port) setStatus(value);
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        if (viewer !== port) return;
        viewer = undefined;
        setStatus({ state: "Disconnected", reason: "Reopen EchoTab and run echotab connect" });
      });
    }

    observe();
    document.addEventListener("visibilitychange", observe);
    return () => {
      document.removeEventListener("visibilitychange", observe);
      reset();
    };
  }, []);

  const { state, reason, profile } = status;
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
