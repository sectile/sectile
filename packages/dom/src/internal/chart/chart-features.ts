import type { Result, StableID } from '@sectile/core'
import type { DOMChartFeature, DOMChartNavigation, NormalizedDOMChartNavigation } from './chart.contracts.js'
import { ChartNavigationAdapter } from './chart.navigation.js'
import { invalidRenderer } from './chart.result.js'
import { ChartGuides } from './guides.js'
import { tryNormalizeDOMChartNavigation } from './navigation-options.js'
import { tryCreateChartRenderer } from './renderers/create-renderer.js'

/** The code a connected chart has beside what every chart needs. */
export interface DOMChartAbilities {
  readonly createRenderer: typeof tryCreateChartRenderer | null
  readonly Guides: typeof ChartGuides | null
  readonly navigation: {
    readonly normalize: typeof tryNormalizeDOMChartNavigation
    readonly Adapter: typeof ChartNavigationAdapter
  } | null
}

/** Abilities as a feature. The type hides them, since how a chart does its work is not for the page that composes it. */
function feature(abilities: Partial<DOMChartAbilities>): DOMChartFeature {
  return Object.freeze(abilities) as unknown as DOMChartFeature
}

/** Draws the marks with the default renderer. A chart without a `renderer` of its own requires it. */
export const domChartRendererFeature: DOMChartFeature = /* @__PURE__ */ feature({ createRenderer: tryCreateChartRenderer })

/** Draws the axes, the grid and the legend in the page. Without it they belong to the renderer. */
export const domChartGuidesFeature: DOMChartFeature = /* @__PURE__ */ feature({ Guides: ChartGuides })

/** Moves the view with the pointer, the wheel and the keyboard. */
export const domChartNavigationFeature: DOMChartFeature = /* @__PURE__ */ feature({
  navigation: { normalize: tryNormalizeDOMChartNavigation, Adapter: ChartNavigationAdapter },
})

/** Everything a chart can do. */
export const everyDOMChartFeature: readonly DOMChartFeature[] = [domChartRendererFeature, domChartGuidesFeature, domChartNavigationFeature]

/** The abilities of some features together, or null where one of them is not a feature. */
export function domChartAbilities(features: readonly DOMChartFeature[]): DOMChartAbilities | null {
  if (!Array.isArray(features)) return null
  let abilities: DOMChartAbilities = { createRenderer: null, Guides: null, navigation: null }
  for (const added of features as readonly (Partial<DOMChartAbilities> | null | undefined)[]) {
    if (added === null || typeof added !== 'object') return null
    abilities = { ...abilities, ...added }
  }
  return abilities
}

/** Reads the navigation of a chart. Without the feature it can only ask for none, which is null. */
export function tryReadDOMChartNavigation<ID extends StableID>(
  rules: DOMChartAbilities['navigation'],
  navigation: DOMChartNavigation<ID> | undefined,
): Result<NormalizedDOMChartNavigation<ID> | null> {
  if (rules !== null) return rules.normalize(navigation)
  const { drag = 'none', wheel = 'native', pinch = false, keyboard = false } = navigation ?? {}
  return drag === 'none' && wheel === 'native' && !pinch && !keyboard
    ? { ok: true, value: null } : invalidRenderer('Chart navigation requires domChartNavigationFeature.')
}
