import { z } from "zod";

import { collect, restore, restorePlan } from "./archive";
import {
  BridgeError,
  granted,
  httpUrl,
  inventory,
  requireAccess,
  sessions,
  tabRecord,
  visibleTab,
} from "./browser";
import { snapshot } from "./snapshot";

export { BridgeError };

const id = z.int().nonnegative();
const empty = z.strictObject({});
const target = z.strictObject({ tabId: id });

function command<T>(schema: z.ZodType<T>, run: (args: T) => Promise<unknown>) {
  return async (params: unknown) => {
    const parsed = schema.safeParse(params);
    if (!parsed.success) throw new BridgeError("INVALID_ARGUMENT");
    return run(parsed.data);
  };
}

async function list(filter?: { query?: string; active?: boolean }) {
  const { tabs, windows, groups } = await inventory();
  const query = filter?.query?.toLowerCase();
  return {
    windows,
    groups: groups ?? [],
    ...(!groups && { gaps: { groups: "READ_FAILED" } }),
    tabs: tabs.filter((tab) =>
      filter?.active
        ? tab.active
        : !query ||
          tab.title.toLowerCase().includes(query) ||
          tab.url.toLowerCase().includes(query),
    ),
  };
}

const actions = {
  "tabs.list": command(empty, () => list()),
  "tabs.search": command(z.strictObject({ query: z.string().min(1).max(2048) }), list),
  "tabs.active": command(empty, () => list({ active: true })),
  "sessions.list": command(empty, async () => {
    requireAccess(await granted("sessions"));
    return { sessions: await sessions() };
  }),
  "tabs.open": command(
    z.strictObject({ url: httpUrl, windowId: id.optional() }),
    async ({ url, windowId }) => {
      const win =
        windowId === undefined
          ? await chrome.windows.getLastFocused({ windowTypes: ["normal"] })
          : await chrome.windows.get(windowId);
      requireAccess(!win.incognito && win.id !== undefined && win.type === "normal");
      const tab = await chrome.tabs.create({ windowId: win.id, url, active: true });
      return { tab: tabRecord(tab) };
    },
  ),
  "tabs.focus": command(target, async ({ tabId }) => {
    const tab = await visibleTab(tabId);
    await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
    return { tab: tabRecord(await visibleTab(tabId)) };
  }),
  "tabs.navigate": command(target.extend({ url: httpUrl }), async ({ tabId, url }) => {
    await visibleTab(tabId);
    await chrome.tabs.update(tabId, { url });
    return { tab: tabRecord(await visibleTab(tabId)) };
  }),
  "tabs.close": command(target, async ({ tabId }) => {
    await visibleTab(tabId);
    await chrome.tabs.remove(tabId);
    return { closed: tabId };
  }),
  "tabs.restore": command(
    z.strictObject({ sessionId: z.string().min(1) }),
    async ({ sessionId }) => {
      requireAccess(await granted("sessions"));
      const entries = await chrome.sessions.getRecentlyClosed();
      const found = entries.some(({ tab }) => tab?.sessionId === sessionId && !tab.incognito);
      if (!found) throw new BridgeError("SESSION_NOT_FOUND");
      const restored = await chrome.sessions.restore(sessionId);
      if (!restored?.tab) throw new BridgeError("RESTORE_INCOMPLETE");
      return { tab: tabRecord(restored.tab) };
    },
  ),
  "archive.collect": command(empty, collect),
  "archive.restore": command(restorePlan, restore),
  "page.snapshot": command(target.extend({ origin: httpUrl }), ({ tabId, origin }) =>
    snapshot(tabId, origin),
  ),
};

export async function capabilities() {
  const scripting = await granted("scripting");
  return Object.keys(actions).filter((action) => action !== "page.snapshot" || scripting);
}

export async function execute(action: string, params: unknown) {
  if (typeof action !== "string" || !Object.hasOwn(actions, action)) {
    throw new BridgeError("UNSUPPORTED_ACTION");
  }
  return actions[action as keyof typeof actions](params);
}
