# EchoTab CLI Bridge 1.2.1 · icon update

Use the compiled extension ZIP from [68a6d86](https://github.com/yuxiaoli/echotab/commit/68a6d865d70ea45c34ab00e5a6358f5bfebff285). This preview keeps version 1.2.1 and ID `gegdkpoikeoneailhjnjejbbjnnklbab`.

```text
129ec41ae860f161765a958de366a212542fcd4a2681c503ad8f252054a41af3  echotab-chrome-mv3-68a6d865d70e.zip
```

## Upgrade in place from 5234def89ca4

1. Verify the digest with `Get-FileHash -Algorithm SHA256 .\echotab-chrome-mv3-68a6d865d70e.zip`. Extract to an empty staging folder. The root must contain `manifest.json`.
2. When the acceptance window is free, back up the current unpacked folder. Copy the staged contents over the same files at the same path. Keep Chrome's profile, extension storage and Native Host registration in place. This update needs no toolkit installation.
3. In `chrome://extensions`, enable Developer mode and click **Reload** on EchoTab CLI Bridge. Reopen its home tab. Keep the existing installation and browser process. Check the ID above and the **Connected to Helper** indicator. A card reload can create a new bridge session. Refresh the session ID before targeting tabs.
4. To roll back, restore the backed-up files at the same path and reload the card.

The toolbar action and manifest share four size-specific icons in `public/icons`. The home tab uses the 16 px asset at 1× and can select the 32 px version on denser displays. Generating all sizes from a single 128 px raster can change neutral pixels at the edges.

## Windows verification · Chrome 158.0.8127.89

![EchoTab home tab and pinned toolbar action](native-toolbar.png)

[Extensions manager](native-manager.png) · [2× toolbar and tab](hidpi-toolbar.png) · [2× extensions manager](hidpi-manager.png)

| Before Reload | After Reload |
|---|---|
| ![Orange icon](card-before.png) | ![Electric Green icon](card-after.png) |

The small orange badge in both captures is Chrome's unpacked-extension overlay. The icon center changed from `#EA580B` to `#11FF00`. We sampled all four assets, the pinned toolbar and home tab at 1× and 2×, and the extension manager at 1×. The **Connected to Helper** dot remained `#34C759`.

| Raster | Changed pixels | Changed neutral pixels | Changed alpha values |
|---|---:|---:|---:|
| 16 × 16 | 104 | 0 | 0 |
| 32 × 32 | 308 | 0 | 0 |
| 48 × 48 | 617 | 0 | 0 |
| 128 × 128 | 4005 | 0 | 0 |

- The three matching extension sources, website PNGs (180 and 512 px) and ICO frames (16, 32 and 48 px) passed the same neutral and alpha checks. The website artwork was verified locally. No website was deployed.
- Compared all 16 ZIP entries with the previous build. Only five active icon PNGs, the manifest action mapping and home favicon links changed. All JavaScript and CSS files were byte-identical. The extension key and permissions stayed unchanged.
- Loaded the prior ZIP into disposable Chrome, overlaid the new files and reloaded the same card. The profile ID and saved settings object matched. With the existing RC3 registration, targeted Client `echotab connect` passed in 1.985 s. cmd2 `echotab status` confirmed the same profile and session in 2.468 s. The deployed profile remained untouched.
- WXT production build, CSS conversion, ZIP verification and 16/16 local tests passed. The TypeScript comparison found the same 76 diagnostics as develop. These are local test results.
