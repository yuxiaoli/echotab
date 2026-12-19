import { BridgeError, capabilities, execute } from "./commands";
import { currentStatus, healthTTL, statusChannel, type BridgeStatus } from "./status";

const host = "com.yuxiaoli.echotab";
const extensionId = "gegdkpoikeoneailhjnjejbbjnnklbab";
const version = 1;
const wakeAlarm = "echotab:bridge-wake";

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
  let retry: ReturnType<typeof setTimeout> | undefined;
  let delay = 1000;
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

  function schedule() {
    connecting = false;
    reset = undefined;
    retry = setTimeout(connect, delay);
    delay = Math.min(15_000, delay * 2);
  }

  async function connect() {
    if (connecting) return;
    connecting = true;
    clearTimeout(retry);
    publish({ state: "Connecting" });
    if (chrome.runtime.id !== extensionId) {
      publish({ state: "Error", reason: "Unexpected extension ID" });
      return;
    }
    let port: chrome.runtime.Port;
    try {
      profile = await identifier(chrome.storage.local, "echotab-bridge-profile");
      session = await identifier(chrome.storage.session, "echotab-bridge-session");
      port = chrome.runtime.connectNative(host);
    } catch {
      publish({ state: "Error", reason: "Native connection unavailable" });
      schedule();
      return;
    }

    let closed = false;
    let welcomed = false;
    let pingId: string | undefined;
    let sentAt = 0;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let timeout = setTimeout(() => drop("Handshake timeout"), healthTTL);

    function drop(reason?: string) {
      if (closed) return;
      closed = true;
      clearTimeout(timeout);
      clearInterval(heartbeat);
      port.disconnect();
      publish(reason ? { state: "Error", reason } : { state: "Disconnected" });
      schedule();
    }

    reset = () => drop();
    function ping() {
      if (closed || pingId) return;
      pingId = crypto.randomUUID();
      sentAt = Date.now();
      port.postMessage({ type: "ping", id: pingId });
    }

    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message;
      drop(/forbidden|denied/i.test(reason ?? "") ? "Native host access denied" : undefined);
    });
    port.onMessage.addListener(async (message) => {
      if (closed || !message) return;
      if (message.type === "error") {
        switch (message.code) {
          case "VERSION_MISMATCH":
            return drop("Incompatible Helper version");
          case "UNAUTHORIZED":
            return drop("Access denied");
          case "PROFILE_BUSY":
            return drop("Profile already connected");
          default:
            return drop();
        }
      }
      if (message.type === "welcome" && !welcomed) {
        if (message.v !== version) return drop("Incompatible Helper version");
        welcomed = true;
        ping();
        heartbeat = setInterval(ping, 4000);
        return;
      }
      if (!welcomed) return;
      if (message.type === "pong" && pingId && message.id === pingId) {
        if (Date.now() - sentAt >= healthTTL) return drop("Health check expired");
        pingId = undefined;
        delay = 1000;
        clearTimeout(timeout);
        timeout = setTimeout(() => drop("Health check expired"), healthTTL);
        publish({ state: "Connected", expiresAt: Date.now() + healthTTL });
        return;
      }
      if (message.type !== "request" || typeof message.id !== "string") return;
      const { id, action, params } = message;
      try {
        if (currentStatus(status).state !== "Connected") throw new BridgeError("DISCONNECTED");
        const data = await execute(action, params);
        if (!closed) send(port, id, { ok: true, data });
      } catch (error) {
        const code = error instanceof BridgeError ? error.message : "CHROME_ERROR";
        if (!closed) send(port, id, { ok: false, code });
      }
    });
    const actions = await capabilities();
    if (!closed)
      port.postMessage({ type: "hello", v: version, profile, session, capabilities: actions });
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
      currentStatus(status).state === "Connected"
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
    viewer.postMessage(currentStatus(status));
    if (!connecting) void connect();
  });
  const permissionsChanged = () => {
    reset?.();
    void connect();
  };
  chrome.permissions.onAdded.addListener(permissionsChanged);
  chrome.permissions.onRemoved.addListener(permissionsChanged);
  chrome.runtime.onStartup.addListener(() => void connect());
  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === wakeAlarm) void connect();
  });
  // A failed host can leave MV3 idle long enough to lose its retry timer.
  void chrome.alarms.create(wakeAlarm, { periodInMinutes: 0.5 });
  void connect();
}
