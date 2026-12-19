# Windows test record

## 1.1.0 connection checks

The extension tests exercise a real worker message handler with fake Chrome ports. They check the challenge, route and version, reuse a parked host, discard delayed acknowledgements and results, and advance timers through idle periods without generating extra traffic. For live Windows checks use the matching release's acceptance record.

## 1.0.4 historical results

On Windows x64 build 26300.9974 with Chrome for Testing 154.0.8037.57, a fresh profile opened two ordinary windows before the local Helper was started. The first inventory returned three synthetic same-URL tabs with distinct IDs, two active tabs and two windows. No CDP attachment or debug port was used for that profile. The browser process and extension session survived a Helper restart. Repeating the external CLI probe passed listing, search, focus, open, navigate, close, archive, unchanged snapshot, verification, preview, apply and incremental capture.

A separate automated Chrome for Testing profile exercised the actual extension home page and Native Messaging host. The status read Connected with rgb(17, 255, 0) while no CLI was running, Disconnected with rgb(239, 68, 68) after Helper stop, Error with the same red and an incompatible version tooltip against a test Helper advertising v2, and Connected after restarting the matching Helper. Reloading the panel refreshed the state. A foreign tab ID failed and a denied page snapshot reported a permission error. The same page in both authorized backends could be identified via its isolated content script. Crossed pairs of identical pages failed verification.

Both light and dark panels showed rgb(17, 255, 0) on a selected tab's leading edge and the exact Fuse search span. The keyboard outline was also checked on a focused tab link. A repeat with a fresh profile confirmed the built-in Untagged row was captured without requiring timestamps.

Restarting the ordinary test browser retained the profile UUID and rotated the session. The old session returned STALE_ROUTE. Reusing the same version and restarting an unpacked browser also revealed a cached service worker from an earlier development build. Version 1.0.4 and the documented explicit extension reload address that upgrade case.

The extension tests cover unknown and expired health evidence, tab visibility and routing, denied permissions, archive field filtering, group restoration and Fuse match spans. For manual checks use Settings → Data, approve only the intended sources and site, and repeat a capture. Live approval of optional permission prompts was deliberately left to the user. The consumer Chrome installation, real user data and other operating systems were not tested.
