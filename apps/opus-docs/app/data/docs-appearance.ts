import { defineTheme, type ThemeOverrides } from "@connextable/ui";

export const docsHeaderButton = { size: "sm", variant: "ghost" } as const;

export const docsAppearanceOptions = {
  dashboard: [{ value: "inset", label: "인셋" }, { value: "flush", label: "전체 너비" }],
  sidebar: [{ value: "regular", label: "기본" }, { value: "narrow", label: "좁게" }],
  theme: [{ value: "light", label: "밝게" }, { value: "dark", label: "어둡게" }],
  accent: [{ value: "default", label: "기본" }, { value: "blue", label: "파랑" }, { value: "violet", label: "보라" }],
  corners: [{ value: "default", label: "기본" }, { value: "square", label: "각지게" }, { value: "rounded", label: "둥글게" }],
  density: [{ value: "default", label: "기본" }, { value: "compact", label: "조밀하게" }, { value: "roomy", label: "여유 있게" }],
} as const;

export type DocsAppearance = {
  [Key in keyof typeof docsAppearanceOptions]: (typeof docsAppearanceOptions)[Key][number]["value"];
};

export const defaultDocsAppearance: Readonly<DocsAppearance> = {
  dashboard: "flush",
  sidebar: "regular",
  theme: "light",
  accent: "default",
  corners: "default",
  density: "default",
};
const dark: ThemeOverrides = {
  "color-surface": "#151b22",
  "color-surface-muted": "#202933",
  "color-surface-hover": "#27333f",
  "color-surface-active": "#304051",
  "color-text": "#edf2f6",
  "color-text-muted": "#aebbc8",
  "color-placeholder": "#a2afbd",
  "color-disabled": "#818f9e",
  "color-border": "#3b4958",
  "color-border-hover": "#7d8c9b",
  "color-border-strong": "#8b98a6",
  "color-success": "#82d5b2",
  "color-warning": "#f1c988",
  "color-danger": "#ff9b9d",
  "color-on-accent": "#132030",
  "shadow-elevated": "0 0.5rem 1.5rem rgb(0 0 0 / 35%)",
};

const accents = {
  default: { light: "#245b73", dark: "#98c9df" },
  blue: { light: "#295bae", dark: "#9dbfff" },
  violet: { light: "#6748a2", dark: "#cbb2ff" },
} as const;

const corners = {
  default: {},
  square: { "radius-xs": "0.0625rem", "radius-sm": "0.125rem", "radius-md": "0.25rem", "radius-lg": "0.375rem", "panel-radius": "0.5rem" },
  rounded: { "radius-xs": "0.375rem", "radius-sm": "0.75rem", "radius-md": "1rem", "radius-lg": "1.25rem", "panel-radius": "1.5rem" },
} as const satisfies Record<DocsAppearance["corners"], ThemeOverrides>;

const densities = {
  default: {},
  compact: { "control-height-small": "2rem", "control-height": "2.625rem", "control-height-large": "3.125rem", "space-sm": "0.375rem", "space-md": "0.625rem" },
  roomy: { "control-height-small": "2.5rem", "control-height": "3.25rem", "control-height-large": "3.75rem", "space-sm": "0.625rem", "space-md": "0.875rem" },
} as const satisfies Record<DocsAppearance["density"], ThemeOverrides>;

export function docsTheme({ theme, accent, corners: radius, density }: DocsAppearance) {
  const isDark = theme === "dark";
  const shade = isDark ? "white" : "black";
  const color = accents[accent][theme];
  const accentColors: ThemeOverrides = isDark || accent !== "default" ? {
    "color-accent": color,
    "color-accent-hover": `color-mix(in srgb, var(--ui-color-accent) 88%, ${shade})`,
    "color-accent-active": `color-mix(in srgb, var(--ui-color-accent) 76%, ${shade})`,
    "color-accent-soft": "color-mix(in srgb, var(--ui-color-accent) 13%, var(--ui-color-surface))",
    "color-focus": "color-mix(in srgb, var(--ui-color-accent) 75%, var(--ui-color-text))",
  } : {};
  return defineTheme({
    colorScheme: theme,
    tokens: { ...(isDark ? dark : {}), ...accentColors, ...corners[radius], ...densities[density] },
  });
}
