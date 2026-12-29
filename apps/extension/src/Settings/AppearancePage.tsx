import { Input } from "@echotab/ui/Input";
import { Label } from "@echotab/ui/Label";
import { Separator } from "@echotab/ui/Separator";
import { Switch } from "@echotab/ui/Switch";
import { ToggleGroup, ToggleGroupItem } from "@echotab/ui/ToggleGroup";
import {
  CheckIcon,
  DesktopIcon,
  MixerHorizontalIcon,
  MoonIcon,
  SunIcon,
} from "@radix-ui/react-icons";
import chroma from "chroma-js";
import { useState } from "react";

import { accentTokens } from "~/store/accent";
import { accentColors, parseAccentHex, Theme } from "~/store/schema";
import { settingStoreActions, useSettingStore } from "~/store/settingStore";

import { SettingsContent, SettingsPage, SettingsTitle } from "./SettingsLayout";

const customOption = "custom";

function AccentColor({ value }: { value: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const custom = editing || !Object.values(accentColors).includes(value);
  const hex = chroma(value).hex().toUpperCase();
  const invalid = draft !== null && !parseAccentHex(draft);

  function select(option: string) {
    if (!option) return;
    setDraft(null);
    setEditing(option === customOption);
    if (option !== customOption) settingStoreActions.updateSettings({ accentColor: option });
  }

  function edit(text: string) {
    setEditing(true);
    setDraft(text);
    const accentColor = parseAccentHex(text);
    if (accentColor) settingStoreActions.updateSettings({ accentColor });
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Label id="accent-label">Accent Color</Label>
          <div className="text-muted-foreground text-sm">Change EchoTab&apos;s accent color.</div>
        </div>
        <ToggleGroup
          id="accent-color"
          aria-labelledby="accent-label"
          variant="outline"
          className="flex-wrap gap-2.5 border-0"
          spacing={2}
          type="single"
          value={custom ? customOption : value}
          onValueChange={select}>
          {Object.entries(accentColors).map(([name, color]) => (
            <ToggleGroupItem
              key={color}
              value={color}
              aria-label={`Set ${name} accent color`}
              title={`${name} · ${chroma(color).hex().toUpperCase()}`}
              style={{ backgroundColor: color, color: accentTokens(color)["--primary-foreground"] }}
              className="data-[state=on]:ring-foreground data-[state=on]:ring-offset-background size-6! rounded-full! border-0! p-0 shadow data-[state=on]:ring-1 data-[state=on]:ring-offset-2">
              {!custom && value === color && <CheckIcon aria-hidden className="size-4" />}
            </ToggleGroupItem>
          ))}
          <ToggleGroupItem
            value={customOption}
            aria-label="Custom accent color"
            className="h-8 gap-1.5 px-2.5 text-xs">
            <MixerHorizontalIcon aria-hidden className="size-3.5" />
            Custom
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      {custom && (
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <Label htmlFor="accent-hex" className="text-muted-foreground text-xs">
              Hex
            </Label>
            <input
              id="accent-picker"
              type="color"
              aria-label="Pick accent color"
              className="focus-ring border-input size-8 cursor-pointer rounded-md border bg-transparent p-0.5 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
              value={hex}
              onChange={(e) => edit(e.target.value.toUpperCase())}
            />
            <Input
              id="accent-hex"
              aria-label="Accent color hex"
              spellCheck={false}
              autoComplete="off"
              value={draft ?? hex}
              onChange={(e) => edit(e.target.value)}
              onBlur={() => {
                if (!invalid) setDraft(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.stopPropagation();
                  if (!invalid) event.currentTarget.blur();
                }
              }}
              aria-invalid={invalid}
              aria-describedby={invalid ? "accent-error" : undefined}
              className="w-25 font-mono text-sm"
            />
          </div>
          {invalid && (
            <div id="accent-error" role="alert" className="text-destructive-foreground text-xs">
              Enter six hex digits, for example #12ABEF.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AppearancePage() {
  const settings = useSettingStore((s) => s.settings);

  return (
    <SettingsPage>
      <SettingsTitle>Appearance</SettingsTitle>
      <SettingsContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="hide-favicons">Hide Favicons</Label>
            <div className="text-muted-foreground text-sm">Hide favicons for a cleaner look.</div>
          </div>
          <Switch
            id="hide-favicons"
            checked={settings?.hideFavicons ?? false}
            onCheckedChange={(v) => {
              settingStoreActions.updateSettings({ hideFavicons: v });
            }}
          />
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-2 text-sm">
          <div className="flex flex-col gap-1">
            <Label htmlFor="theme">Theme</Label>
            <div className="text-muted-foreground text-sm">Change EchoTab&apos;s theme.</div>
          </div>
          <ToggleGroup
            id="theme"
            variant="outline"
            type="single"
            value={settings.theme}
            onValueChange={(t) => {
              if (t) settingStoreActions.updateSettings({ theme: t as Theme });
            }}>
            <ToggleGroupItem value={Theme.Light} aria-label="Set light theme" size="sm">
              <SunIcon className="h-4 w-4" />
            </ToggleGroupItem>
            <ToggleGroupItem value={Theme.Dark} aria-label="Set dark theme" size="sm">
              <MoonIcon className="h-4 w-4" />
            </ToggleGroupItem>
            <ToggleGroupItem value={Theme.System} aria-label="Set system theme" size="sm">
              <DesktopIcon className="h-4 w-4" />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <Separator />
        <AccentColor value={settings.accentColor} />
      </SettingsContent>
    </SettingsPage>
  );
}
