# EchoTab CLI Bridge for Chrome

Use a dedicated Chrome profile for the first run. Register the paired Shared Browser Native Messaging host with the Windows package, extract the compiled extension into a durable folder, then use **Load unpacked** in chrome://extensions. Do not replace the Web Store copy. This build has a distinct extension ID, `gegdkpoikeoneailhjnjejbbjnnklbab`. It sees only its own EchoTab storage. Use the original app's export/import workflow if you decide to migrate saved items. Keep the same unpacked directory when updating. Reload the extension after replacing its files.

Start `shared-browser-helper start --local`. Open EchoTab and compare the profile prefix at the top to `shared-browser bridge backends --json`. Hover for the full profile ID. The CLI can exit between requests.

Use **Reload** on this extension's card in chrome://extensions after any in-place upgrade. Closing the browser alone can retain an earlier service worker. Verify the displayed extension version and confirm `sessions.list` appears in the EchoTab capabilities before running commands.

| Indicator | Meaning |
| --- | --- |
| Grey Unknown or Connecting | Pending check, reconnect or expired evidence |
| Green Connected | A compatible Helper acknowledged a fresh health check on this profile's port |
| Red Disconnected | Native connection lost or host unavailable |
| Red Error | Handshake failure, duplicate profile or rejected connection. Hover for a short reason |

The background worker generates a local profile UUID and stores the session UUID in Chrome session storage. No stored green state is trusted. A new panel subscribes to the worker. Heartbeats run every four seconds and expire after ten. During an outage a retry timer and a Chrome alarm wake the connection. There is no dependency on Playwright for tab operations.

## Access and scope

- The user-level host allows exactly this extension origin. No web page can submit a bridge action. The bridge uses the internal Chrome port and an allowlist validated in both directions. The inherited all-sites access is used by existing EchoTab content features. The bridge does not implement arbitrary JavaScript, debugger calls, request forwarding, cookie access or remote control over HTTP.
- Tabs, windows, groups, bookmarks and recently closed sessions use the current non-incognito profile. Internal Chrome pages can appear in inventory with a blank URL. Open and navigate accept HTTP(S) without user info. Chrome may refuse protected actions. Archive restore creates new windows from eligible URLs.
- **Settings → Data → Local archive** lets you request optional history and download metadata access. History is capped at 50,000 results. Downloads do not contain files. A page text snapshot also requires an exact approved origin, the scripting grant, an explicit target and a matching top document at extraction time. No automatic permission confirmation. Only allow sites whose visible text you want to read locally.
- URL queries, fragments, user information and likely secret paths are omitted. Free text can still be sensitive. Protect the local archive accordingly. Stored lists, tags and saved tabs belong to this installation. Missing or restricted categories appear as gaps.
- Keep the profile and session from the same backend row. Never infer shared targets from the URL. The optional identity check accepts the top-frame content script's own sender tab ID. It only runs on HTTP(S) pages in the extension's isolated world.

See [native message schema](../data/native-message.schema.json), [example](../data/native-message.example.json) and [build commands](../scripts/commands.sh). Each UTF-8 JSON object is prefixed by its 32-bit native byte length. Large results use ordered chunks of a serialized result. The Helper rejects mismatched IDs, caps reassembly at 64 MiB and never retries a timed-out mutation. Keep the host-to-Chrome request under 1 MiB.

To uninstall, unregister this build's host with the Windows package. Disabling the unpacked extension preserves its data. Removing it through Chrome removes this build's storage, so export first. Neither action removes the separate Web Store profile data.
