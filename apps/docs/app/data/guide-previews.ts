import type { Component } from 'vue'
import { catalogPreviews } from '#build/docs-catalog-previews.js'
import { componentGuidePreviewFraming, type GuidePreviewFraming } from './guide-preview-framing'
import { layoutExamples, type LayoutExample } from './layout-examples'

type PreviewLoader = () => Promise<{ default: Component }>
export type GuidePreview = { load: PreviewLoader } & (
  | { framing: 'layout'; previewProps?: LayoutExample['previewProps'] }
  | { framing?: Exclude<GuidePreviewFraming, 'layout'>; previewProps?: { slug: string } }
)

const catalogExamplePreviews = import.meta.glob<{ default: Component }>([
  '../components/catalog/*.vue', '../components/catalog/examples/*.vue', '../components/catalog/sources/*.vue',
])
const guidePreviewGroups: readonly { slugs: readonly string[]; load: PreviewLoader }[] = [
  {
    slugs: ['button', 'icon-button', 'interval-action-button', 'toggle-button', 'anchor', 'copy-to-clipboard', 'async-action', 'primitive'],
    load: () => import('../components/guide-index/GuideActionPreviews.vue'),
  },
  {
    slugs: ['text-field', 'password-field', 'email-field', 'url-field', 'tel-field', 'search-field',
      'editable', 'pin-input', 'tags-input', 'number-field', 'spin-button', 'quantity-field',
      'slider', 'multi-thumb-slider', 'file-input', 'file-upload', 'form'],
    load: () => import('../components/guide-index/GuideInputPreviews.vue'),
  },
  {
    slugs: ['checkbox', 'switch', 'select', 'rating', 'combobox', 'cascade-select', 'tree-select'],
    load: () => import('../components/guide-index/GuideSelectionPreviews.vue'),
  },
  {
    slugs: ['date-field', 'date-range-field', 'time-range-field', 'date-time-field', 'date-time-range-field'],
    load: () => import('../components/guide-index/GuideDateTimePreviews.vue'),
  },
  {
    slugs: ['menu', 'menu-button', 'menubar', 'context-menu', 'dialog', 'alert-dialog', 'drawer', 'sheet', 'confirm-provider'],
    load: () => import('../components/guide-index/GuideOverlayPreviews.vue'),
  },
  {
    slugs: ['spinner', 'progress', 'meter', 'timer'],
    load: () => import('../components/guide-index/GuideStatusPreviews.vue'),
  },
  {
    slugs: ['virtual-list', 'virtual-spatial', 'virtualizer'],
    load: () => import('../components/guide-index/GuideVirtualPreviews.vue'),
  },
  {
    slugs: ['app-provider', 'host-provider', 'theme-provider'],
    load: () => import('../components/guide-index/GuideProviderPreviews.vue'),
  },
  {
    slugs: ['file-list', 'lightbox'],
    load: () => import('../components/guide-index/GuideMediaPreviews.vue'),
  },
  {
    slugs: ['toolbar', 'description-list'],
    load: () => import('../components/guide-index/GuideContentPreviews.vue'),
  },
]
const guideExampleOverrides: Readonly<Partial<Record<string, PreviewLoader>>> = {
  disclosure: () => import('../components/examples/DisclosureExample.vue'),
  'radio-group': () => import('../components/examples/RadioGroupExample.vue'),
  ruler: () => import('../components/examples/RulerScaleExampleDemo.vue'),
  'canvas-viewport': () => import('../components/examples/CanvasViewportStaticExample.vue'),
  'angle-scale': () => import('../components/examples/AngleScaleExampleDemo.vue'),
  'path-scale': () => import('../components/examples/PathScaleExampleDemo.vue'),
  'coordinate-axes': () => import('../components/examples/CoordinateAxesExampleDemo.vue'),
  'status-bar': () => import('../components/examples/StatusBarTextExample.vue'),
  'command-palette': () => import('../components/guide-index/GuideCommandPalettePreview.vue'),
  'time-field': () => import('../components/guide-index/GuideTimePickerPreview.vue'),
  toast: () => import('../components/guide-index/GuideToastPreview.vue'),
}

export function layoutGuidePreview({ load, previewProps }: LayoutExample): GuidePreview {
  return { load, framing: 'layout', previewProps }
}

export function catalogPreviewFiles(slug: string) {
  return catalogPreviews[slug] ?? { preview: `${slug}.vue`, source: `${slug}.vue` }
}

export function catalogExamplePreview(slug: string): PreviewLoader {
  if (slug === 'window-splitter') return () => import('../components/examples/WindowSplitterCodeExample.vue')
  const load = catalogExamplePreviews[`../components/catalog/${catalogPreviewFiles(slug).preview}`]
  if (!load) throw new Error(`Missing catalog example: ${slug}`)
  return load
}

export function guidePreview(slug: string): GuidePreview {
  const layout = layoutExamples.find(example => example.layout === slug)
  if (layout) return layoutGuidePreview(layout)

  const framing = componentGuidePreviewFraming(slug)
  if (framing === 'chart') {
    return { load: catalogExamplePreviews[`../components/catalog/${catalogPreviewFiles(slug).source}`]!, framing }
  }
  const group = guidePreviewGroups.find(previews => previews.slugs.includes(slug))
  if (group) return { load: group.load, framing, previewProps: { slug } }

  const load = guideExampleOverrides[slug] ?? catalogExamplePreview(slug)
  return { load, framing }
}
