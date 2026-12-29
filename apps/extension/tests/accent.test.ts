import assert from "node:assert/strict";
import { test } from "node:test";
import chroma from "chroma-js";

import { accentTokens } from "../src/store/accent";
import { accentColors, parseAccentHex, SettingsSchema, Theme } from "../src/store/schema";

test("Appearance keeps all four existing presets and adds Electric Green", () => {
  assert.deepEqual(accentColors, {
    Orange: "oklch(0.69 0.26 36.81)",
    Blue: "oklch(0.47 0.26 263.61)",
    Green: "oklch(0.53 0.25 145.77)",
    Purple: "oklch(0.57 0.27 337.5)",
    "Electric Green": "#11FF00",
  });
});

test("only complete hex edits produce a setting", () => {
  assert.equal(parseAccentHex("#a2b3c4"), "#A2B3C4");
  assert.equal(parseAccentHex(" 10aBaB "), "#10ABAB");
  for (const draft of ["", "#", "#fff", "11FF0", "#GGAA99", "#ff112233", "red", "var(--card)"]) {
    assert.equal(parseAccentHex(draft), null);
  }
});

test("the same setting round-trips through each theme and supplies readable highlights", () => {
  for (const accentColor of [
    ...Object.values(accentColors),
    "#1234AB",
    "#000000",
    "#FFFFFF",
    "#777777",
  ]) {
    for (const theme of Object.values(Theme)) {
      const raw = { id: "one", updatedAt: "today", accentColor, theme, hideFavicons: true };
      const saved = SettingsSchema.parse(JSON.parse(JSON.stringify(raw)));
      assert.equal(saved.hideFavicons, true);
      assert.equal(saved.theme, theme);
      assert.equal(saved.accentColor, accentColor);
      const tokens = accentTokens(saved.accentColor);
      assert.equal(tokens["--primary"], accentColor);
      assert.equal(tokens["--ring"], accentColor);
      assert.match(tokens["--accent"], /var\(--primary\)/);
      assert.ok(chroma.contrast(accentColor, tokens["--primary-foreground"]) >= 4.5);
    }
  }
});

test("a missing or invalid old accent preserves the rest of the settings", () => {
  for (const accentColor of [undefined, "", null, "custom", "url(example)"]) {
    const saved = SettingsSchema.parse({
      id: "one",
      updatedAt: "today",
      theme: Theme.Dark,
      accentColor,
    });
    assert.equal(saved.accentColor, accentColors.Orange);
    assert.equal(saved.theme, Theme.Dark);
  }
});
