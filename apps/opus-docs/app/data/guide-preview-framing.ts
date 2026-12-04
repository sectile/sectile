import { catalogBySlug } from "./catalog";

export type GuidePreviewFraming = "wide" | "showcase" | "chart" | "calendar" | "layout";

export function componentGuidePreviewFraming(slug: string): "wide" | "chart" | "calendar" | undefined {
  if (slug === "chart") return "chart";
  if (slug === "calendar" || slug === "range-calendar") return "calendar";
  if (slug === "description-list" || slug === "status-bar" || catalogBySlug.get(slug)?.wide) return "wide";
}
