# EchoTab 1.2.1 Windows acceptance · 2026-12-29

The [current icon candidate, checksum, upgrade steps and Windows screenshots](ICONS.md) cover build `68a6d865d70e`. The earlier builds below document the accent preference and connection work.

## Earlier default accent candidate

[Extension build 5234def](https://github.com/yuxiaoli/echotab/commit/5234def89ca4de6988600f936df293224a23806e) · [Shared Browser launcher 711c5a3](https://github.com/yuxiaoli/shared-browser/commit/711c5a386936cf5b928acf6973c86f471128b6ae). Local candidates for joint review. No release or tag.

```text
15765221636810d5ba50647f2f82176446ecf1adf94cba83842a6b8dff6a67cb  echotab-chrome-mv3-5234def89ca4.zip
f901ed496d8340b9dcca1a77129ec1fa1800d2362b0a615f28e71bdd91497eda  shared-browser-bridge-win-x64.zip
```

## Electric Green default · Chrome 158.0.8127.89

New profiles start with **Electric Green** (`#11FF00`). A valid saved accent always wins, including Orange. Older previews cannot distinguish an explicit Orange selection from their saved default. We preserve both. If the accent is absent or invalid, the existing preference parser uses Electric Green and keeps other settings.

| First opening of Appearance | Home page before choosing an accent |
|---|---|
| ![Electric Green preselected](default-settings.png) | ![Default and Connected to Helper](fresh.png) |

- Verified every file in the unpacked production ZIP against its archive (16/16) and confirmed extension ID `gegdkpoikeoneailhjnjejbbjnnklbab`. Tests used disposable, signed-out Windows Chrome profiles. No changes to the running acceptance profile or Host registration.
- On first open, the selected toggle, persisted preference, primary token and focus ring all used `#11FF00`. The dot beside **Connected to Helper** stayed `#34C759` in light and [dark mode](dark-default.png). The connected layout passed at 20 widths from 320 to 1140 CSS px.
- The existing registered Host pointed to the 1.3.0-rc.2 toolkit during this run. The 1.2.1 Client's targeted `echotab connect` succeeded in 1.984 s. In cmd2, `echotab status` confirmed the same profile and session in 3.063 s.
- Two separate profiles loaded the previous ZIP (`6aab938`), selected dark mode and either [Orange](upgrade-orange.png) or [Custom #12ABEF](upgrade-custom.png), then upgraded in place through the Chrome card's Reload action. Both switched to the new compiled page and retained the complete saved settings object and bridge profile ID.
- The real importer also restored [Purple and dark mode](legacy-purple.png) from a synthetic legacy `cmdtab-ui-store-1` record. Each of the four historical HSL values maps to its original preset. Existing modern settings take priority.
- All five presets, valid and invalid hex edits, the native color input, theme changes and reload passed. The production build and 16/16 tests passed. The TypeScript comparison reported the same 76 diagnostics as develop.

To upgrade a 1.2.1 preview, verify the ZIP name and digest above. Extract it to an empty staging directory. Disable only the candidate extension, back up its compiled folder and replace the contents at the same path. Enable it and reload the extension card. Keep the current matching toolkit and registration. No Chrome restart is needed.

## Earlier toolbar checks · 6aab938

The following screenshots and timings document the [earlier candidate](https://github.com/yuxiaoli/echotab/commit/6aab938a028c9d48e29d88ebc29373e3854a0f40) with the 1.2.1 Native Host. The default color follow-up did not repeat the Host interruption or Helper restart.

The installed OpenCLI extension (manifest 1.0.28 in OpenCLI-2.1.0) sets the connected state and “Connected to daemon” in `popup.js` lines 35–36. Its `popup.html` line 45 gives `.dot.connected` the color `#34c759`. EchoTab uses the same 8 px green dot beside a text label, with a short separator before the three actions. The visible status, accessible name and tooltip all use **Connected to Helper** or **Disconnected from Helper**. The tooltip and accessible description retain the profile identifier and any recovery instructions. The wire protocol stays unchanged.


| Connected to Helper | Disconnected from Helper |
|---|---|
| ![Connected to Helper](connected.png) | ![Disconnected from Helper](disconnected.png) |
| [375 px connected](narrow.png) | [375 px disconnected](disconnected-375.png) |
| [320 px connected](connected-320.png) | [320 px disconnected](disconnected-320.png) |

These screenshots show the unpacked production ZIP in disposable, signed-out profiles on Windows x64. Chrome ran headless. The UI check used the 1.2.1 Client and cmd2 shell, the installed 1.2.1 Host (its running executable matched the SHA-256 of the Native Host binary inside the toolkit) and the existing Local Helper. All 16 files read back identically to the ZIP. The ID remained `gegdkpoikeoneailhjnjejbbjnnklbab`.

1. `shared-browser.exe echotab connect --profile <test-uuid> --json` completed in 4.593 s and the extension displayed Connected to Helper. The indicator computed to `rgb(52, 199, 89)`.
2. Stopping only the verified Native Host child of the disposable Chrome process changed the text to Disconnected from Helper. `echotab status --profile <test-uuid> --json` returned `EXTENSION_NOT_READY` in 1.813 s.
3. Reloading the EchoTab page restored the connection. In cmd2, `echotab connect --profile <test-uuid> --json` confirmed the same profile and session in 3.297 s. A second CLI connect and cmd2 status verified that identity again. A loopback tab returned HTTP 200 with the expected title and URL, then closed. Timings include process startup.
4. Both states passed at 1140, 936, 900, 832, 831, 768, 512, 496, 495, 448, 416, 415, 400, 390, 375, 374, 368, 360, 359 and 320 CSS px. Across 40 checks the labels fit without clipping. All three buttons remained 32 px wide and vertically centered. Their right edge and the position of the Tabs control stayed fixed between states. The text occupied two lines below 496 px and one line at larger widths.
5. Chrome's accessibility snapshots reported one status named “Connected to Helper” or “Disconnected from Helper”. The test compared the visible label and accessible description to the full title. With only COMSPEC removed, Chrome showed the [native launch error](launch-failed.png).

## Appearance

[Dark mode with Electric Green](dark-electric.png) shows the separate accent and connected colors. Chrome reported `#11FF00` for the primary and ring tokens after reload and `rgb(52, 199, 89)` for the dot.

| Settings → Appearance, Electric Green | Custom color in dark mode |
|---|---|
| ![Electric Green](electric.png) | ![Custom](custom.png) |

- The original four options (Orange, Blue, Green, Purple) and Electric Green each survived a real reload. The test checked the selected toggle, persisted `echotab-settings` value, computed `--primary` and `--ring`.
- Invalid `#ZZZ` was marked invalid and retained `#11FF00`. Typing `12abef` saved `#12ABEF`. Selecting `#D92378` via the native color input updated the hex field, survived reload and stayed selected under dark, light and system settings. The test drove the input through Playwright, without automating the OS color dialogue.
- 14/14 extension tests passed. The production build passed. The full TypeScript check still reports 76 diagnostics. Comparing the same dependency tree with sources from `6ad86f1` yielded the same 76 by file, diagnostic code and message.

## Earlier Windows launcher checks

The earlier 1.2.1 Helper restart tests used the [previous extension build 9e21ac4](https://github.com/yuxiaoli/echotab/commit/9e21ac4037010aa4927957262bf4827e5ca9d7e8). The toolbar revision changes presentation only. The follow-up used the registration already on the machine. It required no registry edits or restarts of the managed acceptance browser.

- With Chrome open before the Helper, status showed Disconnected, cmd2 connect succeeded in 3.171 s, then CLI connect succeeded in 1.546 s. After a Helper restart the same host and session reconnected in 1.250 s.
- The first runtime reload attempt used a temporary debugging install without enabling Developer mode and returned `ERR_BLOCKED_BY_CLIENT`. With Developer mode enabled, the Chrome extensions card **Reload** test passed with the candidate extension and restored 1.1.0 Host. The same profile got a fresh session and cmd2 connect passed in 2.438 s. See the [launcher investigation](https://github.com/yuxiaoli/shared-browser/blob/codex/echotab-host-recovery/docs/ECHOTAB-WINDOWS-121.md).
