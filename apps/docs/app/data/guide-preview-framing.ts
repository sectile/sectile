import { chartGuideSlugs } from './chart-catalog.ts'

export type GuidePreviewFraming = 'wide' | 'showcase' | 'chart' | 'calendar' | 'layout'
const chartPreviews = new Set(['chart', ...chartGuideSlugs])

/** Previews drawn in the browser as the card scrolls into view, because the prerendered markup lacks part of them. */
export const clientPreviewSlugs: ReadonlySet<string> = new Set([
  ...chartPreviews,
  // PathScale measures its path to place the marks, which only a browser can do.
  'path-scale',
])

const fullWidthPreviews = new Set([
  'ruler', 'lightbox', 'scroll-area', 'tree-reorder', 'file-list', 'transfer', 'window-splitter',
  'grid', 'data-table', 'data-grid', 'data-tree-grid', 'tree-grid', 'reorder', 'status-bar',
])

export function componentGuidePreviewFraming(slug: string): 'wide' | 'chart' | 'calendar' | undefined {
  if (chartPreviews.has(slug)) return 'chart'
  if (slug === 'calendar' || slug === 'range-calendar') return 'calendar'
  if (fullWidthPreviews.has(slug)) return 'wide'
}
