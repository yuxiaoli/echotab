# Command reference only. Copy and run individual commands as needed.
# Run from the repository root in Bash with Node 24 and pnpm 10.26.0.
# Install the extension and workspace packages from the lockfile.
pnpm install --frozen-lockfile --filter @echotab/extension... --filter echotab
# Start the WXT development build.
pnpm --filter @echotab/extension dev
# Run the Native Messaging, inventory, consent and search tests.
pnpm --dir apps/extension dlx tsx@4.23.16 --test tests/bridge.test.ts
# Build WXT without invoking the unpinned npx fallback.
pnpm --dir apps/extension exec wxt build
# Convert content CSS to px after each production build.
pnpm --dir apps/extension dlx tsx@4.23.16 scripts/remToPxCss.ts .output/chrome-mv3/content-scripts
# Run the existing app lint checks.
pnpm --filter @echotab/extension lint
# Package the converted build and write its SHA-256 checksum in Windows PowerShell.
powershell.exe -NoProfile -File scripts/package-bridge.ps1
# Query the paired Windows Helper from a terminal with the client on PATH.
shared-browser bridge backends --json
# List tabs using the exact route printed above. Replace both UUID placeholders.
shared-browser bridge tabs.list --backend echotab --profile '<profile-uuid>' --session '<session-uuid>' --json
# See the installed Helper package for the full client command catalog.
shared-browser bridge --help
