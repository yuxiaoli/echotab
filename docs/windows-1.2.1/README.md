# EchoTab 1.2.1 Windows acceptance · 2026-12-29

[Extension build 6545bea](https://github.com/yuxiaoli/echotab/commit/6545bea39f14789525710f5ecd645b259de1dd24) · [Shared Browser launcher 711c5a3](https://github.com/yuxiaoli/shared-browser/commit/711c5a386936cf5b928acf6973c86f471128b6ae). Local candidates for joint review. No release or tag.

```text
a28c53a40469483f00ef5d7ecfdd7794699a7116e9cacd65838e44ba4e7d4cb8  echotab-chrome-mv3-6545bea39f14.zip
f901ed496d8340b9dcca1a77129ec1fa1800d2362b0a615f28e71bdd91497eda  shared-browser-bridge-win-x64.zip
```

## Upper-right toolbar in Windows Chrome 158.0.8127.89

The installed OpenCLI extension (manifest 1.0.28 in OpenCLI-2.1.0) sets the connected state and “Connected to daemon” in `popup.js` lines 35–36. Its `popup.html` line 45 gives `.dot.connected` the color `#34c759`. EchoTab uses the same 8 px green dot beside a text label, with a short separator before the three actions. The label grows to the left so the buttons stay put.

| Verified handshake | Disposable Native Host stopped |
|---|---|
| ![Connected](connected.png) | ![Disconnected](disconnected.png) |
| [375 px connected](narrow.png) | [375 px disconnected](disconnected-375.png) |

These screenshots show the unpacked production ZIP in disposable, signed-out profiles on Windows x64. Chrome ran headless. The UI check used the 1.2.1 Client and cmd2 shell, the installed 1.2.1 Host (its running executable matched the SHA-256 of the Native Host binary inside the toolkit) and the existing Local Helper. All 16 files read back identically to the ZIP. The ID remained `gegdkpoikeoneailhjnjejbbjnnklbab`.

1. `shared-browser.exe echotab connect --profile <test-uuid> --json` returned Connected in 4.390 s. The indicator computed to `rgb(52, 199, 89)`.
2. Stopping only the verified Native Host child of the disposable Chrome process changed the text to Disconnected. `echotab status --profile <test-uuid> --json` returned `EXTENSION_NOT_READY` in 1.359 s.
3. Reloading the EchoTab page restored the connection. In cmd2, `echotab connect --profile <test-uuid> --json` confirmed the same profile and session in 2.343 s. A second CLI connect and cmd2 status verified that identity again. A loopback tab returned HTTP 200 with the expected title and URL, then closed. Timings include process startup.
4. Both states passed at 1140, 832, 831, 768, 416, 415, 400, 375, 374, 360, 359 and 320 CSS px. All 24 checks found one status, three buttons, a zero vertical center offset, a fixed right edge for each width, no overlap with the neighboring group and matching tooltip and accessible details.
5. With only COMSPEC removed, Chrome showed the [native launch error](launch-failed.png). The Shared Browser status assertion was also run against live 1.1.0 and current 1.2.1 extension pages.

## Appearance

[Dark mode with Electric Green](dark-electric.png) shows the separate accent and connected colors. Chrome reported `#11FF00` for the primary and ring tokens after reload and `rgb(52, 199, 89)` for the dot.

| Settings → Appearance, Electric Green | Custom color in dark mode |
|---|---|
| ![Electric Green](electric.png) | ![Custom](custom.png) |

- The original four options (Orange, Blue, Green, Purple) and Electric Green each survived a real reload. The test checked the selected toggle, persisted `echotab-settings` value, computed `--primary` and `--ring`.
- Invalid `#ZZZ` was marked invalid and retained `#11FF00`. Typing `12abef` saved `#12ABEF`. Selecting `#D92378` via the native color input updated the hex field, survived reload and stayed selected under dark, light and system settings. The test drove the input through Playwright, without automating the OS color dialogue.
- 13/13 extension tests passed. The production build passed. The full TypeScript check still reports 76 diagnostics. Comparing the same dependency tree with sources from `6ad86f1` yielded the same 76 by file, diagnostic code and message.

## Earlier Windows launcher checks

The earlier 1.2.1 Helper restart tests used the [previous extension build 9e21ac4](https://github.com/yuxiaoli/echotab/commit/9e21ac4037010aa4927957262bf4827e5ca9d7e8). The toolbar revision changes presentation only. The follow-up used the registration already on the machine. It required no registry edits or restarts of the managed acceptance browser.

- With Chrome open before the Helper, status showed Disconnected, cmd2 connect succeeded in 3.171 s, then CLI connect succeeded in 1.546 s. After a Helper restart the same host and session reconnected in 1.250 s.
- The first runtime reload attempt used a temporary debugging install without enabling Developer mode and returned `ERR_BLOCKED_BY_CLIENT`. With Developer mode enabled, the Chrome extensions card **Reload** test passed with the candidate extension and restored 1.1.0 Host. The same profile got a fresh session and cmd2 connect passed in 2.438 s. See the [launcher investigation](https://github.com/yuxiaoli/shared-browser/blob/codex/echotab-host-recovery/docs/ECHOTAB-WINDOWS-121.md).
