export const healthTTL = 10_000;
export const statusChannel = "echotab:bridge-status";

export type BridgeState = "Unknown" | "Connecting" | "Connected" | "Disconnected" | "Error";

export interface BridgeStatus {
  state: BridgeState;
  profile?: string;
  expiresAt?: number;
  reason?: string;
}

// A sleeping worker or a frozen tab cannot keep a green indicator alive.
export function currentStatus(status: BridgeStatus, now = Date.now()): BridgeStatus {
  if (status.state === "Connected" && (!status.expiresAt || now >= status.expiresAt)) {
    return { state: "Unknown", profile: status.profile };
  }
  return status;
}
