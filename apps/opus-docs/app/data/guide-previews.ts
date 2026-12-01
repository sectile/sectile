import type { Component } from "vue";
import { catalogBySlug } from "./catalog";
import { layoutExamples } from "./layout-examples";

type PreviewLoader = () => Promise<{ default: Component }>;
export type GuidePreview = {
  load: PreviewLoader;
  framing?: "wide" | "layout" | "chart";
  scene?: string;
};

const catalogExamples = import.meta.glob<{ default: Component }>("../components/catalog/*.vue");
const standaloneExamples: Readonly<Partial<Record<string, PreviewLoader>>> = {
  "description-list": () => import("../components/examples/DescriptionListExample.vue"),
  disclosure: () => import("../components/examples/DisclosureExample.vue"),
  form: () => import("../components/form/FormFieldExample.vue"),
  progress: () => import("../components/examples/ProgressExample.vue"),
  "radio-group": () => import("../components/examples/RadioGroupExample.vue"),
  ruler: () => import("../components/examples/RulerExample.vue"),
  "status-bar": () => import("../components/examples/StatusBarZoomExample.vue"),
};

const controls = new Set(["button", "toggle-button", "input", "checkbox", "switch", "spinner", "file-input", "pin-input"]);
const overlays = new Set([
  "dialog", "alert-dialog", "confirm-provider", "drawer", "sheet", "popover", "tooltip", "toast", "lightbox",
  "command-palette", "menu", "menu-button", "context-menu", "menubar", "navigation-menu", "navigation-menu-popover",
  "select", "combobox", "listbox", "cascade-select", "tree-select",
  "date-picker", "date-range-picker", "date-time-picker", "date-time-range-picker", "time-picker", "color-picker",
  "month-picker", "month-range-picker", "year-picker", "year-range-picker",
]);

export function guidePreview(slug: string): GuidePreview {
  const layout = layoutExamples.find(example => example.layout === slug);
  if (layout) return { load: layout.load, framing: "layout" };
  if (controls.has(slug)) return { scene: slug, load: () => import("../components/guide-index/GuideControlPreview.vue") };
  if (overlays.has(slug)) return {
    scene: slug,
    load: () => import("../components/guide-index/GuideOverlayPreview.vue"),
  };
  if (slug === "reorder" || slug === "tree-reorder") {
    return { scene: slug, load: () => import("../components/guide-index/GuideReorderPreview.vue") };
  }

  const load = standaloneExamples[slug] ?? catalogExamples[`../components/catalog/${slug}.vue`];
  if (!load) throw new Error(`Missing index preview: ${slug}`);
  if (slug === "chart") return { load, framing: "chart" };
  const wide = slug === "description-list" || slug === "status-bar" || catalogBySlug.get(slug)?.wide;
  return { load, framing: wide ? "wide" : undefined };
}
