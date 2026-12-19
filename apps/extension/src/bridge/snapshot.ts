import { BridgeError, granted, httpUrl, requireAccess, visibleTab } from "./browser";

const key = "echotab-bridge-origins";

export function parseOrigin(input: string) {
  const url = new URL(httpUrl.parse(input));
  if (url.pathname !== "/" || url.search || url.hash) throw new BridgeError("INVALID_ARGUMENT");
  return url.origin;
}

export async function approvedOrigins(): Promise<string[]> {
  const value = (await chrome.storage.local.get(key))[key];
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];
}

export async function setOrigins(values: string[]) {
  await chrome.storage.local.set({ [key]: Array.from(new Set(values)) });
}

// This fixed function executes in the isolated top frame. Recheck the origin
// there in case the tab navigated after the background permission check.
function visibleText(expectedOrigin: string) {
  if (location.origin !== expectedOrigin || !document.body) return null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const excluded = [
    "form",
    "input",
    "textarea",
    "select",
    "option",
    "output",
    "[contenteditable]",
    "[role=textbox]",
    "script",
    "style",
    "template",
    "noscript",
    "[hidden]",
    "[aria-hidden=true]",
  ].join(",");
  const lines: string[] = [];
  let size = 0;
  while (walker.nextNode()) {
    const parent = walker.currentNode.parentElement;
    if (
      !parent ||
      parent.closest(excluded) ||
      !parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
      continue;
    const value = walker.currentNode.textContent?.trim();
    if (!value) continue;
    size += value.length + 1;
    if (size > 500_000) return { tooLarge: true, text: "" };
    lines.push(value);
  }
  return { tooLarge: false, text: lines.join("\n") };
}

export async function snapshot(tabId: number, origin: string) {
  requireAccess(await granted("scripting"));
  requireAccess((await approvedOrigins()).includes(origin));
  const tab = await visibleTab(tabId);
  requireAccess(Boolean(tab.url && !tab.pendingUrl && new URL(tab.url).origin === origin));
  const results = await chrome.scripting
    .executeScript({
      target: { tabId, frameIds: [0] },
      world: "ISOLATED",
      func: visibleText,
      args: [origin],
    })
    .catch(() => []);
  const body = results[0]?.result;
  if (!body) throw new BridgeError("PERMISSION_DENIED");
  if (body.tooLarge) throw new BridgeError("RESULT_LIMIT");
  return { tabId, origin, text: body.text };
}
