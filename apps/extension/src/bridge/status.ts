export const statusChannel = "echotab:bridge-status";

export type BridgeState = "Unknown" | "Connecting" | "Connected" | "Disconnected" | "Error";

export interface BridgeStatus {
  state: BridgeState;
  profile?: string;
  reason?: string;
}

const labels: Record<BridgeState, string> = {
  Unknown: "Unknown",
  Connecting: "Connecting to Helper",
  Connected: "Connected to Helper",
  Disconnected: "Disconnected from Helper",
  Error: "Error",
};

export function describeBridgeStatus({ state, reason, profile }: BridgeStatus) {
  const label = labels[state];
  const detail = [reason, profile && `Profile ${profile}`].filter(Boolean).join(" · ");
  return { label, detail, tooltip: detail ? `${label} · ${detail}` : label };
}
