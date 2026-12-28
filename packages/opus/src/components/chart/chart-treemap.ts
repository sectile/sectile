import { chartTreemapHeader, type ChartTreemapSpacing } from '@sectile/chart/hierarchy'

/** Spacing the hierarchy owner applies when it nests treemap children. */
export const treemapSpacing = { gap: 3, header: 28, padding: 6 } as const satisfies ChartTreemapSpacing

export function treemapHeader({ width, height }: { readonly width: number; readonly height: number }) {
  return chartTreemapHeader(treemapSpacing.header, width, height)
}
