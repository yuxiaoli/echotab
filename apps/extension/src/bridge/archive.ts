import { z } from "zod";

import { ListSchema, SavedTabSchema, TagSchema } from "../store/schema";
import { BridgeError, granted, httpUrl, inventory, label, safeUrl, sessions } from "./browser";

async function bookmarks() {
  const records: object[] = [];
  function visit(nodes: chrome.bookmarks.BookmarkTreeNode[]) {
    for (const {
      id,
      title,
      url,
      parentId,
      index,
      dateAdded,
      dateGroupModified,
      children,
    } of nodes) {
      records.push({
        id,
        title: label(title),
        url: safeUrl(url),
        parentId,
        index,
        dateAdded,
        dateGroupModified,
      });
      if (children) visit(children);
    }
  }
  visit(await chrome.bookmarks.getTree());
  return records;
}

// Read the last persisted stores, without initializing UI stores or running migrations.
// Whitelist fields rather than forwarding local settings, sharing IDs, free-form
// notes, icon data, or arbitrary data in the storage envelope.
async function savedItems(records: Record<string, object[]>, gaps: Record<string, string>) {
  const bookmarksKey = "echotab-bookmark-store";
  const tagsKey = "echotab-tag-store";
  const stored = await chrome.storage.local.get([bookmarksKey, tagsKey]);
  const read = <T>(key: string, field: string, name: string, schema: z.ZodType<T>): T[] => {
    const source = stored[key];
    if (!source) return [];
    const data = z.record(z.string(), z.unknown()).safeParse(source);
    if (data.success) {
      const envelope = z.record(z.string(), z.unknown()).safeParse(data.data.data ?? data.data);
      const items = envelope.success ? envelope.data[field] : undefined;
      if (Array.isArray(items)) {
        return items.flatMap((item) => {
          const result = schema.safeParse(item);
          if (result.success) return [result.data];
          gaps[name] = "INVALID_DATA";
          return [];
        });
      }
    }
    gaps[name] = "INVALID_DATA";
    return [];
  };
  // EchoTab's built-in Untagged row predates timestamps. Do not discard user
  // tags just because one record came from a different store version.
  const storedTag = TagSchema.partial({ createdAt: true, updatedAt: true });
  records.tags = read(tagsKey, "tags", "tags", storedTag).map(
    ({ id, name, color, favorite, isQuick, isAI, createdAt, updatedAt }) => ({
      id,
      name: label(name),
      color,
      favorite,
      isQuick,
      isAI,
      createdAt,
      updatedAt,
    }),
  );
  records.lists = read(bookmarksKey, "lists", "lists", ListSchema).map(
    ({ id, title, tabIds, savedAt, updatedAt }) => ({
      id,
      title: label(title),
      tabIds,
      savedAt,
      updatedAt,
    }),
  );
  records.savedTabs = read(bookmarksKey, "tabs", "savedTabs", SavedTabSchema).map(
    ({ id, title, url, tagIds, pinned, savedAt, visitedAt, lastCuratedAt }) => ({
      id,
      title: label(title),
      url: safeUrl(url),
      tagIds,
      pinned,
      savedAt,
      visitedAt,
      lastCuratedAt,
    }),
  );
}

export async function collect() {
  const { tabs, windows, groups } = await inventory();
  const records: Record<string, object[]> = { tabs, windows, groups: groups ?? [] };
  const gaps: Record<string, string> = {};
  if (!groups) gaps.groups = "READ_FAILED";
  if (tabs.some((tab) => !tab.url)) gaps.tabs = "RESTRICTED_URLS";

  async function source(name: chrome.runtime.ManifestPermission, read: () => Promise<object[]>) {
    records[name] = [];
    if (!(await granted(name))) {
      gaps[name] = "PERMISSION_DENIED";
      return;
    }
    try {
      records[name] = await read();
    } catch {
      gaps[name] = "READ_FAILED";
    }
  }
  await Promise.all([
    savedItems(records, gaps).catch(() => {
      for (const name of ["lists", "savedTabs", "tags"]) {
        records[name] = [];
        gaps[name] = "READ_FAILED";
      }
    }),
    source("bookmarks", bookmarks),
    source("sessions", sessions),
    source("history", async () => {
      const items = await chrome.history.search({ text: "", startTime: 0, maxResults: 50_000 });
      if (items.length >= 50_000) gaps.history = "RESULT_LIMIT";
      return items.map(({ id, title, url, lastVisitTime, visitCount, typedCount }) => ({
        id,
        title: label(title),
        url: safeUrl(url),
        lastVisitTime,
        visitCount,
        typedCount,
      }));
    }),
    source("downloads", async () => {
      const items = await chrome.downloads.search({ limit: 0 });
      return items
        .filter((d) => !d.incognito)
        .map(({ id, url, startTime, endTime, mime, state, totalBytes, bytesReceived }) => ({
          id,
          url: safeUrl(url),
          startTime,
          endTime,
          mime,
          state,
          totalBytes,
          bytesReceived,
        }));
    }),
  ]);
  return { records, gaps };
}

const group = z.strictObject({
  id: z.int().nonnegative(),
  title: z.string().optional(),
  color: z.enum(["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"]),
  collapsed: z.boolean(),
});
const restoreTab = z.strictObject({
  url: httpUrl,
  pinned: z.boolean(),
  groupId: z.int().min(-1),
});
export const restorePlan = z.strictObject({
  windows: z
    .array(
      z.strictObject({
        tabs: z.array(restoreTab).min(1),
        groups: z.array(group),
      }),
    )
    .min(1),
});

export async function restore({ windows }: z.infer<typeof restorePlan>) {
  const windowIds: number[] = [];
  const tabIds: number[] = [];
  for (const entry of windows) {
    const win = await chrome.windows.create({
      url: entry.tabs.map((t) => t.url),
      incognito: false,
    });
    if (
      !win?.tabs ||
      win.id === undefined ||
      win.incognito ||
      win.tabs.length !== entry.tabs.length
    )
      throw new BridgeError("RESTORE_INCOMPLETE");
    windowIds.push(win.id);
    const members = new Map<number, number[]>();
    for (const [index, tab] of win.tabs.entries()) {
      if (tab.id === undefined) throw new BridgeError("RESTORE_INCOMPLETE");
      tabIds.push(tab.id);
      const item = entry.tabs[index]!;
      if (item.pinned) await chrome.tabs.update(tab.id, { pinned: true });
      else if (item.groupId >= 0) {
        const ids = members.get(item.groupId) ?? [];
        ids.push(tab.id);
        members.set(item.groupId, ids);
      }
    }
    for (const { id, ...details } of entry.groups) {
      const ids = members.get(id);
      if (ids?.length) {
        const newId = await chrome.tabs.group({
          tabIds: [ids[0]!, ...ids.slice(1)],
          createProperties: { windowId: win.id },
        });
        await chrome.tabGroups.update(newId, details);
      }
    }
  }
  return { windowIds, tabIds };
}
