import type { Component } from 'vue'
import { catalogExampleSets, type CatalogExampleSet } from '#build/docs-catalog-examples.js'
import { componentGuidePreviewFraming, type GuidePreviewFraming } from './guide-preview-framing'
import { layoutExamples, type LayoutExample } from './layout-examples'

type PreviewLoader = () => Promise<{ default: Component }>
export type GuidePreview = { load: PreviewLoader } & (
  | { framing: 'layout'; previewProps?: LayoutExample['previewProps'] }
  | { framing?: Exclude<GuidePreviewFraming, 'layout'>; previewProps?: { slug: string } }
)

// Groups draw a static scene where a prerendered thumbnail cannot show the representative example as it is, such as
// an open popup or a measured viewport. Every other thumbnail renders the representative example itself.
const guidePreviewGroups: readonly { slugs: readonly string[]; load: PreviewLoader }[] = [
  {
    slugs: ['combobox', 'cascade-select', 'tree-select'],
    load: () => import('../components/guide-index/GuideSelectionPreviews.vue'),
  },
  {
    slugs: ['menu', 'menu-button', 'menubar', 'context-menu', 'dialog', 'alert-dialog', 'drawer', 'sheet', 'confirm-provider'],
    load: () => import('../components/guide-index/GuideOverlayPreviews.vue'),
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
]
// Pages outside the catalog name their representative example here, as do catalog pages whose thumbnail shows it open.
// Other catalog pages resolve theirs by slug.
const guideExampleOverrides: Readonly<Partial<Record<string, PreviewLoader>>> = {
  button: () => import('../components/examples/ButtonExampleDemo.vue'),
  'icon-button': () => import('../components/examples/IconButtonShapes.vue'),
  'interval-action-button': () => import('../components/examples/IntervalActionButtonDemo.vue'),
  'toggle-button': () => import('../components/examples/ButtonToggleExampleDemo.vue'),
  'text-field': () => import('../components/examples/TextFieldExample.vue'),
  form: () => import('../components/form/FormSubmitExample.vue'),
  checkbox: () => import('../components/examples/CheckboxExample.vue'),
  switch: () => import('../components/examples/SwitchExample.vue'),
  select: () => import('../components/select/SelectBasicExample.vue'),
  spinner: () => import('../components/examples/SpinnerExample.vue'),
  progress: () => import('../components/examples/ProgressExample.vue'),
  'description-list': () => import('../components/examples/DescriptionListExample.vue'),
  disclosure: () => import('../components/examples/DisclosureExample.vue'),
  'radio-group': () => import('../components/examples/RadioGroupExample.vue'),
  ruler: () => import('../components/examples/RulerScaleExampleDemo.vue'),
  'canvas-viewport': () => import('../components/examples/CanvasViewportStaticExample.vue'),
  'angle-scale': () => import('../components/examples/AngleScaleExampleDemo.vue'),
  'path-scale': () => import('../components/examples/PathScaleExampleDemo.vue'),
  'coordinate-axes': () => import('../components/examples/CoordinateAxesExampleDemo.vue'),
  'status-bar': () => import('../components/examples/StatusBarTextExample.vue'),
  'time-field': () => import('../components/guide-index/GuideTimePickerPreview.vue'),
  toast: () => import('../components/guide-index/GuideToastPreview.vue'),
}

export function layoutGuidePreview({ load, previewProps }: LayoutExample): GuidePreview {
  return { load, framing: 'layout', previewProps }
}

function catalogExampleSet(slug: string) {
  const load = catalogExampleSets[slug]
  if (!load) throw new Error(`Missing catalog example: ${slug}`)
  return load
}

function catalogComponent(slug: string, select: (set: CatalogExampleSet) => (() => Promise<Component>) | undefined): PreviewLoader {
  const loadSet = catalogExampleSet(slug)
  return async () => {
    const load = select(await loadSet())
    if (!load) throw new Error(`Missing catalog example: ${slug}`)
    return { default: await load() }
  }
}

export function catalogExamplePreview(slug: string): PreviewLoader {
  if (slug === 'window-splitter') return () => import('../components/examples/WindowSplitterCodeExample.vue')
  return catalogComponent(slug, set => set.preview)
}

/** Loads the copyable source of a component guide's representative example. */
export async function catalogExampleSource(slug: string) {
  return (await catalogExampleSet(slug)()).source()
}

export function guidePreview(slug: string): GuidePreview {
  const layout = layoutExamples.find(example => example.layout === slug)
  if (layout) return layoutGuidePreview(layout)

  const framing = componentGuidePreviewFraming(slug)
  if (framing === 'chart') return { load: catalogComponent(slug, set => set.thumbnail), framing }
  const group = guidePreviewGroups.find(previews => previews.slugs.includes(slug))
  if (group) return { load: group.load, framing, previewProps: { slug } }

  const load = guideExampleOverrides[slug] ?? catalogExamplePreview(slug)
  return { load, framing }
}
