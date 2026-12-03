import type { Component } from "vue";
import { catalogBySlug } from "./catalog";
import { layoutExamples, type LayoutExample } from "./layout-examples";

type PreviewLoader = () => Promise<{ default: Component }>;
export type GuidePreview = { load: PreviewLoader; eager?: boolean } & (
  | { framing: "layout"; panels?: boolean; previewProps?: LayoutExample["previewProps"] }
  | { framing?: "wide" | "showcase" | "chart" }
);

const catalogExamplePreviews = import.meta.glob<{ default: Component }>("../components/catalog/*.vue");
const guideExampleOverrides: Readonly<Partial<Record<string, PreviewLoader>>> = {
  button: () => import("../components/examples/ButtonExample.vue"),
  "toggle-button": () => import("../components/examples/ButtonToggleExample.vue"),
  input: () => import("../components/examples/InputExample.vue"),
  checkbox: () => import("../components/examples/CheckboxExample.vue"),
  switch: () => import("../components/examples/SwitchExample.vue"),
  select: () => import("../components/select/SelectBasicExample.vue"),
  spinner: () => import("../components/examples/SpinnerExample.vue"),
  "description-list": () => import("../components/examples/DescriptionListExample.vue"),
  disclosure: () => import("../components/examples/DisclosureExample.vue"),
  form: () => import("../components/form/FormSubmitExample.vue"),
  progress: () => import("../components/examples/ProgressExample.vue"),
  "radio-group": () => import("../components/examples/RadioGroupExample.vue"),
  ruler: () => import("../components/examples/RulerExample.vue"),
  "status-bar": () => import("../components/examples/StatusBarTextExample.vue"),
  "command-palette": () => import("../components/guide-index/GuideCommandPalettePreview.vue"),
  "time-field": () => import("../components/guide-index/GuideTimePickerPreview.vue"),
  toast: () => import("../components/guide-index/GuideToastPreview.vue"),
};

export function layoutGuidePreview({ load, panels, previewProps }: LayoutExample): GuidePreview {
  return { load, framing: "layout", panels, previewProps };
}

export function catalogExamplePreview(slug: string): PreviewLoader {
  if (slug === "window-splitter") return () => import("../components/examples/WindowSplitterCodeExample.vue");
  const load = catalogExamplePreviews[`../components/catalog/${slug}.vue`];
  if (!load) throw new Error(`Missing catalog example: ${slug}`);
  return load;
}

export function guidePreview(slug: string): GuidePreview {
  const layout = layoutExamples.find(example => example.layout === slug);
  if (layout) return layoutGuidePreview(layout);

  const load = guideExampleOverrides[slug] ?? catalogExamplePreview(slug);
  if (slug === "chart") return { load, framing: "chart" };
  const wide = slug === "description-list" || slug === "status-bar" || catalogBySlug.get(slug)?.wide;
  // The first row fits at the default scale before the browser can measure it.
  const eager = slug === "button" || slug === "toggle-button";
  return { load, framing: wide ? "wide" : undefined, eager };
}
