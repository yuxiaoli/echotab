import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { collect } from "../src/bridge/archive";
import { startBridge } from "../src/bridge/background";
import { safeUrl } from "../src/bridge/browser";
import { execute } from "../src/bridge/commands";
import { currentStatus, statusChannel } from "../src/bridge/status";
import { tabSearch } from "../src/store/tabSearch";

const site = "https://example.test";
const tab = { id: 1, windowId: 1, active: true, title: "Sample", url: site + "/one?key=omit#omit" };
const sameUrl = { ...tab, id: 2, active: false };
const hidden = { ...tab, id: 3, windowId: 2, title: "omit", incognito: true };
const win = { id: 1, type: "normal", tabs: [tab, sameUrl] };

function fixture() {
  const removed: number[] = [];
  const api = {
    windows: {
      getAll: async () => [win, { id: 2, incognito: true, tabs: [hidden] }],
      getLastFocused: async () => win,
    },
    tabs: {
      get: async (id: number) => [tab, sameUrl, hidden].find((t) => t.id === id),
      remove: async (id: number) => removed.push(id),
    },
    tabGroups: { query: async () => [{ id: 42, windowId: 2, title: "omit" }] },
    permissions: {
      contains: async ({ permissions }: { permissions: string[] }) =>
        !permissions.includes("history"),
    },
    bookmarks: {
      getTree: async () => [{ id: "1", title: "Folder", children: [{ id: "2", url: tab.url }] }],
    },
    downloads: {
      search: async () => [
        { id: 1, filename: "omit" },
        { id: 2, url: "omit", incognito: true },
      ],
    },
    sessions: {
      getRecentlyClosed: async () => [
        { tab: hidden },
        { tab: { ...tab, sessionId: "10" } },
        { window: { sessionId: "11", tabs: [tab] } },
      ],
    },
    storage: {
      local: {
        get: async () => ({
          "echotab-bookmark-store": {
            data: {
              tabs: [
                {
                  id: "a",
                  title: "Test",
                  url: tab.url,
                  tagIds: [1],
                  savedAt: "2026",
                  note: "omit",
                },
              ],
              lists: [
                { id: "b", tabIds: ["a"], savedAt: "2026", updatedAt: "2026", publicId: "omit" },
              ],
            },
          },
          "echotab-tag-store": {
            data: {
              tags: [
                { id: 0, name: "Untagged", color: "#000000", favorite: false },
                { id: 1, name: "Tag", color: "red", createdAt: "2026", updatedAt: "2026" },
              ],
            },
          },
          "echotab-bridge-origins": [site],
        }),
      },
    },
  };
  Object.assign(globalThis, { chrome: api });
  return { api, removed };
}

test("only an explicitly addressed visible tab can be changed", async () => {
  const { removed } = fixture();
  const listing = (await execute("tabs.search", { query: "SAMPLE" })) as { tabs: (typeof tab)[] };
  assert.deepEqual(
    listing.tabs.map((t) => t.id),
    [1, 2],
  );
  const active = (await execute("tabs.active", {})) as typeof listing;
  assert.deepEqual(
    active.tabs.map((t) => t.id),
    [1],
  );
  await assert.rejects(execute("tabs.close", { tabId: 3 }), /TAB_NOT_FOUND/);
  await assert.rejects(execute("tabs.close", { tabId: 11 }), /TAB_NOT_FOUND/);
  await assert.rejects(execute("tabs.close", { tabId: 1, all: true }), /INVALID_ARGUMENT/);
  await assert.rejects(execute("tabs.open", { url: "javascript:void(0)" }), /INVALID_ARGUMENT/);
  await assert.rejects(
    execute("tabs.navigate", { tabId: 1, url: "https://user:pass@example.test" }),
    /INVALID_ARGUMENT/,
  );
  await assert.rejects(execute("tabs.restore", { sessionId: "0" }), /SESSION_NOT_FOUND/);
  await assert.rejects(execute("tabs.restore", { sessionId: "11" }), /SESSION_NOT_FOUND/);
  const { sessions } = (await execute("sessions.list", {})) as { sessions: { type: string }[] };
  assert.deepEqual(
    sessions.map((s) => s.type),
    ["tab", "window"],
  );
  await assert.rejects(execute("toString", {}), /UNSUPPORTED_ACTION/);
  await assert.rejects(execute("cookies.getAll", {}), /UNSUPPORTED_ACTION/);
  await execute("tabs.close", { tabId: 2 });
  assert.deepEqual(removed, [2]);
});

test("archive allows known fields, marks gaps and never reads private windows", async () => {
  const { removed } = fixture();
  const { records, gaps } = await collect();
  assert.equal(gaps.history, "PERMISSION_DENIED");
  assert.equal(records.tabs?.length, 2);
  assert.equal(records.windows?.length, 1);
  assert.equal(records.groups?.length, 0);
  assert.equal(records.sessions?.length, 2);
  assert.equal(records.bookmarks?.length, 2);
  assert.equal(records.tags?.length, 2);
  assert.equal(gaps.tags, undefined);
  for (const name of ["downloads", "savedTabs", "lists"])
    assert.equal(records[name]?.length, 1);
  assert.doesNotMatch(JSON.stringify(records), /omit/);
  assert.equal(safeUrl("file:///profile"), "");
  assert.equal(safeUrl(site + "/oauth/access_token/private"), "");
  assert.equal(safeUrl(tab.url), site + "/one");
  assert.deepEqual(removed, []);
});

test("restore validates all entries before creating windows and uses fresh group IDs", async () => {
  const { api } = fixture();
  let created = 0;
  const updated: number[] = [];
  Object.assign(api.windows, {
    create: async () => {
      created++;
      return win;
    },
  });
  Object.assign(api.tabs, { group: async () => 88, update: async () => {} });
  Object.assign(api.tabGroups, { update: async (id: number) => updated.push(id) });
  const group = { id: 4, title: "Test", color: "grey", collapsed: false };
  const first = { url: site, pinned: true, groupId: -1 };
  const second = { url: site + "/two", pinned: false, groupId: 4 };
  const plan = { tabs: [first, second], groups: [group] };
  const bad = { tabs: [{ ...second, url: "file:///local" }], groups: [] };
  await assert.rejects(execute("archive.restore", { windows: [plan, bad] }), /INVALID_ARGUMENT/);
  assert.equal(created, 0);
  const result = await execute("archive.restore", { windows: [plan] });
  assert.deepEqual(result, { windowIds: [1], tabIds: [1, 2] });
  assert.deepEqual(updated, [88]);
});

test("page text requires a granted origin and a matching top frame", async () => {
  const { api } = fixture();
  let captures = 0;
  Object.assign(api, {
    scripting: {
      executeScript: async () => {
        captures++;
        return [{ result: { text: "Test" } }];
      },
    },
  });
  await assert.rejects(
    execute("page.snapshot", { tabId: 1, origin: site + ".evil" }),
    /PERMISSION_DENIED/,
  );
  await assert.rejects(execute("page.snapshot", { tabId: 3, origin: site }), /TAB_NOT_FOUND/);
  assert.deepEqual(await execute("page.snapshot", { tabId: 1, origin: site }), {
    tabId: 1,
    origin: site,
    text: "Test",
  });
  assert.equal(captures, 1);
});

test("Fuse spans match filtering, including fuzzy searches and changed tabs", () => {
  const index = tabSearch<typeof tab>({
    keys: ["title", { name: "url", weight: 2 }],
    useExtendedSearch: true,
  });
  index.setCollection([tab]);
  const filter = { keywords: ["sample"], looseMatch: false };
  assert.deepEqual(index.search(filter).get(1)?.[0]?.indices, [[0, 5]]);
  assert.ok(index.search({ keywords: ["sampel"], looseMatch: true }).get(1)?.length);
  index.setCollection([{ ...tab, title: "Unrelated" }]);
  assert.equal(index.search(filter).size, 0);
});

function listener<T extends unknown[]>() {
  let callback: (...args: T) => void;
  return {
    addListener(fn: typeof callback) {
      callback = fn;
    },
    fire(...args: T) {
      return callback(...args);
    },
  };
}

test("health needs a matching ping, expires, and disconnect clears identity", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_000 });
  const { api } = fixture();
  const id = "gegdkpoikeoneailhjnjejbbjnnklbab";
  const messages: { type: string; id: string }[] = [];
  const statuses: { state: string }[] = [];
  const port = {
    postMessage: (message: (typeof messages)[number]) => messages.push(message),
    onMessage: listener<[unknown]>(),
    onDisconnect: listener<[]>(),
    disconnect() {},
  };
  const runtime = {
    id,
    connectNative: () => port,
    onStartup: listener(),
    onConnect: listener<[unknown]>(),
    getURL: (name: string) => `chrome-extension://${id}/${name}`,
    onMessage: listener<[unknown, unknown, (x: unknown) => void]>(),
  };
  const area = { get: async () => ({}), set: async () => {} };
  Object.assign(api, {
    runtime,
    extension: {},
    storage: { local: area, session: area },
    alarms: { create() {}, onAlarm: listener() },
  });
  Object.assign(api.permissions, { onAdded: listener(), onRemoved: listener() });
  startBridge();
  await setImmediate();
  runtime.onConnect.fire({
    name: statusChannel,
    sender: { id, url: runtime.getURL("home.html") },
    postMessage: (message: (typeof statuses)[number]) => statuses.push(message),
    onDisconnect: listener(),
  });
  assert.equal(messages[0]?.type, "hello");
  port.onMessage.fire({ type: "welcome", v: 1 });
  port.onMessage.fire({ type: "pong", id: "other" });
  assert.equal(statuses.at(-1)?.state, "Connecting");
  port.onMessage.fire({ type: "pong", id: messages[1]?.id });
  assert.equal(statuses.at(-1)?.state, "Connected");
  const observed = statuses.at(-1)!;
  const sender = { id, frameId: 0, tab, url: site };
  const identities: unknown[] = [];
  const attest = (who: unknown) =>
    runtime.onMessage.fire({ type: "echotab.identity" }, who, (v) => identities.push(v));
  attest(sender);
  attest({ ...sender, frameId: 1 });
  attest({ ...sender, tab: hidden });
  attest({ ...sender, id: "untrusted" });
  assert.equal(identities.length, 1);
  t.mock.timers.tick(10_001);
  assert.equal(currentStatus(observed as { state: "Connected" }).state, "Unknown");
  assert.equal(statuses.at(-1)?.state, "Error");
  attest(sender);
  assert.equal(identities.length, 1);
  t.mock.timers.tick(1001);
  await setImmediate();
  port.onMessage.fire({ type: "welcome", v: 2 });
  assert.equal(statuses.at(-1)?.state, "Error");
  t.mock.timers.tick(2001);
  await setImmediate();
  port.onDisconnect.fire();
  assert.equal(statuses.at(-1)?.state, "Disconnected");
});
