import { z } from "zod";

export class BridgeError extends Error {}

export function requireAccess(allowed: boolean) {
  if (!allowed) throw new BridgeError("PERMISSION_DENIED");
}

export async function granted(permission: chrome.runtime.ManifestPermission) {
  return chrome.permissions.contains({ permissions: [permission] }).catch(() => false);
}

export const httpUrl = z
  .string()
  .max(16_384)
  .refine((value) => {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  });

// Do not persist userinfo, query strings, fragment identifiers, data: URLs or
// likely credentials carried in a path. Keep explicit routing IDs separate.
export function safeUrl(raw?: string) {
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    if (url.username || url.password) return "";
    const path = decodeURIComponent(url.pathname);
    if (/(?:token|secret|password|session|api[-_]?key|signature|[a-z0-9_-]{32,})/i.test(path))
      return "";
    return url.origin + url.pathname;
  } catch {
    return "";
  }
}

export function label(text = "") {
  return text
    .replace(/https?:\/\/\S+/gi, (url) => safeUrl(url))
    .replace(
      /(?:bearer\s+|(?:token|key|secret|password|session|cookie)\s*[=:]\s*)\S+|[a-z0-9_-]{32,}/gi,
      "[redacted]",
    );
}

export function tabRecord(tab: chrome.tabs.Tab) {
  requireAccess(!tab.incognito);
  return {
    id: tab.id,
    windowId: tab.windowId,
    index: tab.index,
    url: safeUrl(tab.pendingUrl || tab.url),
    title: label(tab.title),
    active: tab.active,
    pinned: tab.pinned,
    groupId: tab.groupId,
    audible: tab.audible,
    muted: tab.mutedInfo?.muted,
    discarded: tab.discarded,
    lastAccessed: tab.lastAccessed,
  };
}

export async function visibleTab(tabId: number) {
  const tab = await chrome.tabs.get(tabId).catch(() => undefined);
  if (!tab || tab.incognito || tab.id !== tabId) throw new BridgeError("TAB_NOT_FOUND");
  return tab;
}

export async function inventory() {
  const [all, last] = await Promise.all([
    chrome.windows.getAll({ populate: true, windowTypes: ["normal", "popup", "app", "devtools"] }),
    chrome.windows.getLastFocused().catch(() => undefined),
  ]);
  const visible = all.filter((w) => !w.incognito && w.id !== undefined);
  const windows = visible.map(({ id, focused, state, type }) => ({
    id,
    focused,
    state,
    type,
    lastFocused: id === last?.id,
  }));
  const tabs = visible.flatMap((w) => (w.tabs ?? []).filter((t) => !t.incognito).map(tabRecord));
  const groups = await chrome.tabGroups.query({}).catch(() => undefined);
  return {
    windows,
    tabs,
    groups: groups
      ?.filter((g) => windows.some((w) => w.id === g.windowId))
      .map(({ id, windowId, title, color, collapsed }) => ({
        id,
        windowId,
        title: label(title),
        color,
        collapsed,
      })),
  };
}

export async function sessions() {
  const entries = await chrome.sessions.getRecentlyClosed();
  return entries.flatMap(({ tab, window, lastModified }) => {
    if (window?.incognito || tab?.incognito) return [];
    const tabs = tab ? [tab] : (window?.tabs ?? []);
    if (!tabs.length || tabs.some((t) => t.incognito)) return [];
    return [
      {
        sessionId: tab?.sessionId ?? window?.sessionId,
        type: tab ? "tab" : "window",
        lastModified,
        tabs: tabs.map(tabRecord),
      },
    ];
  });
}
