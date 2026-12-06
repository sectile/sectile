export type GuidePreviewFraming = "wide" | "showcase" | "chart" | "calendar" | "layout";

const fullWidthPreviews = new Set([
  "lightbox", "scroll-area", "tree-reorder", "file-list", "transfer", "window-splitter",
  "grid", "data-table", "data-grid", "data-tree-grid", "tree-grid", "reorder", "status-bar",
]);

export function componentGuidePreviewFraming(slug: string): "wide" | "chart" | "calendar" | undefined {
  if (slug === "chart" || slug === "line-chart" || slug === "bar-chart") return "chart";
  if (slug === "calendar" || slug === "range-calendar") return "calendar";
  if (fullWidthPreviews.has(slug)) return "wide";
}
