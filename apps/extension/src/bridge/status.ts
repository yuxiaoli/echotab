export const statusChannel = "echotab:bridge-status";

export type BridgeState = "Unknown" | "Connecting" | "Connected" | "Disconnected" | "Error";

export interface BridgeStatus {
  state: BridgeState;
  profile?: string;
  reason?: string;
}
