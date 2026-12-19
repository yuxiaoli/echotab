import { Button } from "@echotab/ui/Button";
import { Input } from "@echotab/ui/Input";
import { toast } from "@echotab/ui/Toast";
import { useEffect, useState } from "react";

import { granted } from "./browser";
import { approvedOrigins, parseOrigin, setOrigins } from "./snapshot";

export function ArchivePermissions() {
  const [origins, setSites] = useState<string[]>([]);
  const [site, setSite] = useState("");
  const [allowed, setAllowed] = useState<string[]>([]);

  useEffect(() => {
    async function refresh() {
      setAllowed((await chrome.permissions.getAll()).permissions ?? []);
      setSites(await approvedOrigins());
    }
    void refresh();
    chrome.permissions.onAdded.addListener(refresh);
    chrome.permissions.onRemoved.addListener(refresh);
    return () => {
      chrome.permissions.onAdded.removeListener(refresh);
      chrome.permissions.onRemoved.removeListener(refresh);
    };
  }, []);

  // home.html is a web-accessible resource. Never accept consent in an iframe.
  if (window.top !== window.self) return null;

  async function toggle(permission: "history" | "downloads") {
    const options = { permissions: [permission] };
    const ok = await (
      allowed.includes(permission)
        ? chrome.permissions.remove(options)
        : chrome.permissions.request(options)
    ).catch(() => false);
    if (!ok) toast.error("Chrome did not change this permission");
  }

  async function allowSite() {
    try {
      const origin = parseOrigin(site.trim());
      if (!(await chrome.permissions.request({ permissions: ["scripting"] }))) {
        toast.error("Chrome did not grant access");
        return;
      }
      const next = [...new Set([...(await approvedOrigins()), origin])];
      await setOrigins(next);
      setSites(next);
      setSite("");
    } catch {
      toast.error("Use a full HTTP or HTTPS origin without a path");
    }
  }

  async function revokeSite(origin: string) {
    const next = (await approvedOrigins()).filter((value) => value !== origin);
    await setOrigins(next);
    setSites(next);
    if (!next.length && (await granted("scripting"))) {
      await chrome.permissions.remove({ permissions: ["scripting"] });
    }
  }

  return (
    <section aria-label="Local archive" className="flex flex-col gap-3 text-sm">
      <h2 className="font-medium">Local archive</h2>
      {(["history", "downloads"] as const).map((name) => (
        <div key={name} className="flex items-center justify-between gap-2">
          <span>{name === "history" ? "Browsing history" : "Download metadata"}</span>
          <Button variant="outline" size="sm" onClick={() => toggle(name)}>
            {allowed.includes(name) ? "Revoke" : "Allow"}
          </Button>
        </div>
      ))}
      <label className="font-medium" htmlFor="snapshot-site">
        Page text
      </label>
      <p className="text-muted-foreground">
        Allow the local CLI to capture visible text on each listed site when explicitly requested.
        Page text may contain private information.
      </p>
      <div className="flex gap-2">
        <Input
          id="snapshot-site"
          value={site}
          onChange={(e) => setSite(e.target.value)}
          placeholder="https://example.org"
        />
        <Button variant="outline" disabled={!site.trim()} onClick={allowSite}>
          Allow site
        </Button>
      </div>
      {origins.map((origin) => (
        <div key={origin} className="flex items-center justify-between gap-2">
          <span className="truncate">
            {origin}
            {!allowed.includes("scripting") && " (inactive)"}
          </span>
          <Button variant="outline" size="sm" onClick={() => revokeSite(origin)}>
            Revoke
          </Button>
        </div>
      ))}
    </section>
  );
}
