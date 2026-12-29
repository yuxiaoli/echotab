# EchoTab 1.2.1 Windows acceptance · 2026-12-29

[Extension build 9e21ac4](https://github.com/yuxiaoli/echotab/commit/9e21ac4037010aa4927957262bf4827e5ca9d7e8) · [Shared Browser launcher 711c5a3](https://github.com/yuxiaoli/shared-browser/commit/711c5a386936cf5b928acf6973c86f471128b6ae). Local candidates for joint review. No release or tag.

```text
a4d9d232dc577d49839d1ac8356297dda725c9de18eb7f0452620a5eee4b307f  echotab-chrome-mv3-9e21ac403701.zip
f901ed496d8340b9dcca1a77129ec1fa1800d2362b0a615f28e71bdd91497eda  shared-browser-bridge-win-x64.zip
```

## Chrome 158.0.8127.89 on Windows x64

Screenshots are actual extension pages in disposable profiles with no signed-in tabs. The first two use both candidate ZIPs. One indicator sits below the three controls. Its text and tooltip remain available independently of the accent selection.

| Waiting for the Local Helper | After the verified handshake |
|---|---|
| ![Disconnected](disconnected.png) | ![Connected](connected.png) |

[375 px layout](narrow.png) · [Native launcher error](launch-failed.png)

| Settings → Appearance, Electric Green | Custom color after switching to dark mode |
|---|---|
| ![Electric Green](electric.png) | ![Custom](custom.png) |

- Used the production WXT build and the compiled extension extracted from its ZIP. The extension ID stayed `gegdkpoikeoneailhjnjejbbjnnklbab`. The original four options (Orange, Blue, Green, Purple) and Electric Green each survived a real reload. The test checked the selected toggle, persisted `echotab-settings` value, computed `--primary` and `--ring`.
- Invalid `#ZZZ` was marked invalid and retained `#11FF00`. Typing `12abef` saved `#12ABEF`. Selecting `#D92378` via the native color input updated the hex field, survived reload and stayed selected under dark, light and system settings. The test drove the input through Playwright, without automating the OS color dialogue.
- Removing only COMSPEC produced a Chrome native launch error with a red indicator and a launcher-specific tooltip. With the matching host and Chrome open before the Helper, status showed Disconnected, cmd2 connect succeeded in 3.171 s, then CLI connect succeeded in 1.546 s. After a Helper restart the same host and session reconnected in 1.250 s. Times include starting the client process.
- The first runtime reload attempt used a temporary debugging install without enabling Developer mode and returned `ERR_BLOCKED_BY_CLIENT`. With Developer mode enabled, the Chrome extensions card **Reload** test passed with the candidate extension and restored 1.1.0 Host. The same profile got a fresh session and cmd2 connect passed in 2.438 s. See the [launcher investigation](https://github.com/yuxiaoli/shared-browser/blob/codex/echotab-host-recovery/docs/ECHOTAB-WINDOWS-121.md).
- 13/13 extension tests passed. The production build passed. The full TypeScript check still reports 76 diagnostics. Comparing the same dependency tree with sources from `6ad86f1` yielded the same 76 by file, diagnostic code and message.
