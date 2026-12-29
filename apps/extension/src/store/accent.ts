import chroma from "chroma-js";

export function accentTokens(value: string) {
  const color = chroma(value);
  const darkInk = chroma.contrast(color, "#000") > chroma.contrast(color, "#fff");

  return {
    "--primary": value,
    "--primary-foreground": darkInk ? "#000000" : "#FFFFFF",
    "--ring": value,
    "--accent": "color-mix(in srgb, var(--primary) 12%, var(--card))",
    "--accent-foreground": "var(--card-foreground)",
  };
}
