import { BridgeError, capabilities, execute } from "./commands";
import { statusChannel, type BridgeStatus } from "./status";

const host = "com.yuxiaoli.echotab";
const extensionId = "gegdkpoikeoneailhjnjejbbjnnklbab";
const version = 1;
const handshakeTimeout = 10_000;

function failure(code: string): BridgeStatus {
  switch (code) {
    case "VERSION_MISMATCH":
      return { state: "Error", reason: "Upgrade both EchoTab and the Windows toolkit" };
    case "UNAUTHORIZED":
      return { state: "Error", reason: "Access denied. Check the native host registration" };
    case "PROFILE_BUSY":
      return { state: "Error", reason: "Profile already connected" };
    case "TIMEOUT":
      return { state: "Error", reason: "Handshake timed out. Run echotab connect again" };
    case "HOST_NOT_REGISTERED":
      return { state: "Error", reason: "Register the native host and reopen EchoTab" };
    case "HOST_LAUNCH_FAILED":
      return {
        state: "Error",
        reason: "Chrome could not start the native host. Check its executable and the managed browser launcher (COMSPEC)",
      };
    default:
      return { state: "Disconnected", reason: "Start the local Helper and run echotab connect" };
  }
}

async function identifier(area: chrome.storage.StorageArea, key: string) {
  const stored = (await area.get(key))[key];
  if (typeof stored === "string" && /^[0-9a-f-]{36}$/.test(stored)) return stored;
  const id = crypto.randomUUID();
  await area.set({ [key]: id });
  return id;
}

function send(port: chrome.runtime.Port, id: string, result: object) {
  const message = { type: "result", id, ...result };
  const text = JSON.stringify(message);
  if (new TextEncoder().encode(text).length <= 400_000) {
    port.postMessage(message);
    return;
  }
  // Leave room for escaping (including non-ASCII) and never cut a surrogate pair.
  for (let i = 0; i < text.length; ) {
    let end = Math.min(i + 90_000, text.length);
    if (/[\uD800-\uDBFF]/.test(text[end - 1]!)) end--;
    port.postMessage({ type: "chunk", id, text: text.slice(i, end), last: end === text.length });
    i = end;
  }
}

export function startBridge() {
  if (chrome.extension.inIncognitoContext) return;
  const viewers = new Set<chrome.runtime.Port>();
  let status: BridgeStatus = { state: "Unknown" };
  let profile: string | undefined;
  let session: string | undefined;
  let connecting = false;
  let reset: (() => void) | undefined;

  function publish(next: BridgeStatus) {
    status = { profile, ...next };
    for (const viewer of viewers) {
      try {
        viewer.postMessage(status);
      } catch {
        viewers.delete(viewer);
      }
    }
  }

  async function connect() {
    if (connecting) return;
    connecting = true;
    publish({ state: "Connecting" });
    if (chrome.runtime.id !== extensionId) {
      publish({ state: "Error", reason: "Unexpected extension ID" });
      return;
    }
    let port: chrome.runtime.Port;
    let actions: string[];
    try {
      profile = await identifier(chrome.storage.local, "echotab-bridge-profile");
      session = await identifier(chrome.storage.session, "echotab-bridge-session");
      actions = await capabilities();
      port = chrome.runtime.connectNative(host);
    } catch {
      connecting = false;
      publish({ state: "Error", reason: "Native connection unavailable" });
      return;
    }

    let closed = false;
    let generation = 0;
    let challenge: string | undefined;
    let timeout = setTimeout(() => drop("TIMEOUT"), handshakeTimeout);

    function drop(code = "DISCONNECTED") {
      if (closed) return;
      closed = true;
      clearTimeout(timeout);
      connecting = false;
      reset = undefined;
      port.disconnect();
      publish(failure(code));
    }

    reset = () => drop();
    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message ?? "";
      if (/forbidden|denied/i.test(reason)) return drop("UNAUTHORIZED");
      if (/not found|not registered/i.test(reason)) return drop("HOST_NOT_REGISTERED");
      if (/failed to start native messaging host/i.test(reason)) return drop("HOST_LAUNCH_FAILED");
      drop();
    });
    port.onMessage.addListener(async (message) => {
      if (closed || !message) return;
      if (message.type === "error") return drop(message.code);
      if (message.type === "welcome") return drop("VERSION_MISMATCH");
      if (message.type === "offline") {
        // Chrome still owns this port. A later connect can wake the parked host.
        generation++;
        challenge = undefined;
        clearTimeout(timeout);
        publish(failure(message.code));
        return;
      }
      if (message.type === "probe" || message.type === "connected") {
        if (message.v !== version) return drop("VERSION_MISMATCH");
        if (
          message.profile !== profile ||
          message.session !== session ||
          typeof message.id !== "string" ||
          !/^[a-f0-9]{32}$/.test(message.id)
        )
          return drop("UNAUTHORIZED");
        if (message.type === "probe") {
          challenge = message.id;
          clearTimeout(timeout);
          timeout = setTimeout(() => drop("TIMEOUT"), handshakeTimeout);
          if (status.state !== "Connected") publish({ state: "Connecting" });
          port.postMessage({ type: "proof", v: version, id: challenge, profile, session });
          return;
        }
        if (message.id !== challenge) return;
        challenge = undefined;
        clearTimeout(timeout);
        publish({ state: "Connected" });
        return;
      }
      if (message.type !== "request" || typeof message.id !== "string") return;
      const { id, action, params } = message;
      const started = generation;
      try {
        if (status.state !== "Connected") throw new BridgeError("DISCONNECTED");
        const data = await execute(action, params);
        if (!closed && generation === started) send(port, id, { ok: true, data });
      } catch (error) {
        const code = error instanceof BridgeError ? error.message : "CHROME_ERROR";
        if (!closed && generation === started) send(port, id, { ok: false, code });
      }
    });
    port.postMessage({
      type: "hello",
      v: version,
      bridge: 2,
      profile,
      session,
      capabilities: actions,
    });
  }

  // Only this extension's isolated content script can attest the tab it runs in.
  // Never accept an ID supplied by the page or register an external listener.
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (
      message?.type === "echotab.identity" &&
      sender.id === extensionId &&
      sender.tab?.id !== undefined &&
      !sender.tab.incognito &&
      sender.frameId === 0 &&
      /^https?:\/\//.test(sender.url ?? "") &&
      status.state === "Connected"
    ) {
      respond({ profile, session, tabId: sender.tab.id });
    }
  });

  chrome.runtime.onConnect.addListener((viewer) => {
    if (
      viewer.name !== statusChannel ||
      viewer.sender?.id !== extensionId ||
      viewer.sender.url !== chrome.runtime.getURL("home.html") ||
      viewer.sender.tab?.incognito
    )
      return;
    viewers.add(viewer);
    viewer.onDisconnect.addListener(() => viewers.delete(viewer));
    viewer.postMessage(status);
    if (!connecting) void connect();
  });
  const permissionsChanged = () => {
    reset?.();
    void connect();
  };
  chrome.permissions.onAdded.addListener(permissionsChanged);
  chrome.permissions.onRemoved.addListener(permissionsChanged);
  chrome.runtime.onStartup.addListener(() => void connect());
  // Remove a persistent alarm left by upgrades from 1.0.4.
  void chrome.alarms.clear("echotab:bridge-wake");
  void connect();
}
