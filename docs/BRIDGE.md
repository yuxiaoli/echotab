# EchoTab CLI Bridge for Chrome

## 1.2.1 joint acceptance

See [real Chrome screenshots and Windows results](windows-1.2.1/README.md). This fork defaults to **Electric Green** (`#11FF00`) on a new profile or when a valid saved accent is missing. Upgrades preserve selected presets, including Orange, and custom colors. Select **Settings → Appearance → Accent Color** to choose Orange, Blue, Green, Purple, Electric Green (`#11FF00`) or Custom. Custom accepts a color picked from the palette or six hexadecimal digits with an optional #. Invalid input leaves the saved value intact. Changing themes keeps the selected accent.

The status beside the three upper-right buttons reads **Connected to Helper** or **Disconnected from Helper**. The tooltip and accessible name use the same wording. The connected dot uses OpenCLI's `#34C759` across themes and accent choices. Hover for the full profile ID and connection details. A native launch error means Chrome could not start the registered executable. Check its path and use the corrected Shared Browser managed launcher. A browser already started without the Windows command processor path needs a one-time relaunch by its owner. Ordinary bridge reconnection uses `echotab connect` with the same browser open.

## Install the published 1.1.0 on Windows x64

1. With an authorized GitHub account, get both ZIP assets, the installation notes and `SHA256SUMS.txt` from the matching Shared Browser release `echotab-bridge-v1.1.0`. Check each ZIP using `Get-FileHash -Algorithm SHA256`. GitHub's automatic source archives require a separate build.
2. Extract the Windows toolkit to a durable folder. Run `.\scripts\install-bridge.ps1` from that directory under the Windows account that runs Chrome. This pairs the local Helper and registers Chrome's Native Messaging host.
3. Extract the Chrome MV3 ZIP to a **separate** durable folder. In a dedicated Chrome profile open `chrome://extensions`, enable **Developer mode**, select **Load unpacked** and choose the directory containing `manifest.json`. Leave the directory in place.
4. Verify **EchoTab CLI Bridge** shows version **1.1.0** and ID `gegdkpoikeoneailhjnjejbbjnnklbab`. Only this origin is authorized. The Web Store copy has separate storage and can remain installed. To migrate saved items use EchoTab's export and import controls.

## Connect

Start `.\bin\shared-browser-helper.exe start --local` from the toolkit directory. Chrome and the Helper may start in either order. In another terminal in that directory, run the following commands. The Client can exit between requests.

```powershell
.\bin\shared-browser.exe echotab connect --json
.\bin\shared-browser.exe echotab status --json
.\bin\shared-browser-shell.exe --local
```

In the Shell, use `echotab connect --json` and `echotab status --json`. With multiple profiles, pass `--profile <full-uuid>` to select one explicitly. To see that UUID, right-click the extension icon, choose **Open EchoTab** and hover over the status indicator. Use `--session <session-uuid>` to require a particular session. The extension saves its profile UUID locally and uses Chrome session storage for the session UUID.

Chrome starts a single native host for the extension's port. When the Helper is offline this host waits for a signal. A Client connect asks the Helper to make one attempt within five seconds. If the port is already live the Helper checks it again. A matching profile, session, protocol and fresh challenge must be acknowledged before the worker accepts commands. Status alone never requests a connection. There are no periodic probes or scheduled retries.

If the Helper restarts, run `echotab connect` again. If there is no usable port, check the host registration, reopen EchoTab or click **Reload** on its card at `chrome://extensions`, then retry. Chrome can stay open. The Client cannot start Chrome, launch a second host or directly wake a sleeping worker. Tab operations do not require Playwright.

| Indicator | Meaning |
| --- | --- |
| Grey Unknown or Connecting to Helper | Waiting for the worker or a handshake |
| Green Connected to Helper | Verified on the current port. The worker clears this state on Helper or host disconnect |
| Red Disconnected from Helper | Helper offline or port closed |
| Red Error | Registration, version, permission, timeout or profile problem. Hover for details |

## Upgrade and uninstall

To upgrade from 1.0.4, verify both new ZIPs and keep the previous files for rollback. Close the Shell, stop the old Helper with `.\bin\shared-browser.exe bridge helper.stop --json`, and disable the bridge extension **without removing it**. Register the new toolkit from a fresh folder. Replace the compiled extension files in the original unpacked directory. Enable the extension and click **Reload** on its card. Reopen the panel, check the new version and the same extension ID, start the updated Helper and run `echotab connect`. Keep your Chrome profile and pairing files. A browser restart is unnecessary.

To uninstall, close the Shell, stop the Helper and disable the bridge extension. Run `.\scripts\uninstall-bridge.ps1` in the registered toolkit directory. Export any saved items before removing the extension through Chrome, which erases its local storage. Delete the extracted directories only after unregistering the host and removing the extension. This leaves separate Web Store data and local archives intact.

## Access and scope

- The user-level host allows exactly this extension origin. No web page can submit a bridge action. The bridge uses the internal Chrome port and an allowlist validated in both directions. The inherited all-sites access is used by existing EchoTab content features. The bridge does not implement arbitrary JavaScript, debugger calls, request forwarding, cookie access or remote control over HTTP.
- Tabs, windows, groups, bookmarks and recently closed sessions use the current non-incognito profile. Internal Chrome pages can appear in inventory with a blank URL. Open and navigate accept HTTP(S) without user info. Chrome may refuse protected actions. Archive restore creates new windows from eligible URLs.
- **Settings → Data → Local archive** lets you request optional history and download metadata access. History is capped at 50,000 results. Downloads do not contain files. A page text snapshot also requires an exact approved origin, the scripting grant, an explicit target and a matching top document at extraction time. No automatic permission confirmation. Only allow sites whose visible text you want to read locally.
- URL queries, fragments, user information and likely secret paths are omitted. Free text can still be sensitive. Protect the local archive accordingly. Stored lists, tags and saved tabs belong to this installation. Missing or restricted categories appear as gaps.
- Keep the profile and session from the same backend row. Never infer shared targets from the URL. The optional identity check accepts the top-frame content script's own sender tab ID. It only runs on HTTP(S) pages in the extension's isolated world.

See [native message schema](../data/native-message.schema.json), [example](../data/native-message.example.json) and [build commands](../scripts/commands.sh). Each UTF-8 JSON object is prefixed by its 32-bit native byte length. Large results use ordered chunks of a serialized result. The Helper rejects mismatched IDs, caps reassembly at 64 MiB and never retries a timed-out mutation. Keep the host-to-Chrome request under 1 MiB.

The initial `hello` uses protocol `v: 1` with `bridge: 2`. The Helper sends `probe`, the worker replies `proof` and the Helper confirms `connected`, all with the same nonce and route. An `offline` frame invalidates the handshake but keeps the Chrome port available. A fatal `error` closes it. A legacy welcome requires a matching toolkit upgrade.
