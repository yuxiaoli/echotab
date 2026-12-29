import { useEffect, useState } from "react";

import { describeBridgeStatus, statusChannel, type BridgeStatus } from "./status";

const unknown: BridgeStatus = { state: "Unknown" };
const colors = {
  Unknown: "#9299a2",
  Connecting: "#9299a2",
  Connected: "#34C759",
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

  const { label, detail, tooltip } = describeBridgeStatus(status);
  return (
    <span
      role="group"
      aria-label="Local Helper"
      title={tooltip}
      className="text-foreground/80 inline-flex items-center justify-end gap-2 text-[13px] leading-5 font-medium max-[496px]:gap-1.5 max-[496px]:text-xs">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: colors[status.state] }}
      />
      <span
        role="status"
        aria-label={label}
        aria-description={detail || undefined}
        className="max-[496px]:max-w-20 max-[496px]:text-balance min-[496px]:whitespace-nowrap">
        {label}
      </span>
    </span>
  );
}
