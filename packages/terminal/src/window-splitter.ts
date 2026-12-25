import type { Result } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { SliderConfiguration, SliderControllerOptions, SliderStep } from '@sectile/core/slider'
import { toRangeStep, tryCreateTerminalSlider, type TerminalSliderConnection } from './scalar/range-control.js'

/** What an application can change while the splitter is in use. What it leaves out takes its default. */
export interface WindowSplitterConfiguration extends Omit<SliderConfiguration, 'readOnly'> {
  /** How the areas lie: beside each other or over each other. Defaults to `horizontal`. */
  readonly orientation?: 'horizontal' | 'vertical'
}

export interface WindowSplitterOptions
  extends WindowSplitterConfiguration, Omit<SliderControllerOptions, keyof SliderConfiguration> {
  readonly onUpdate?: () => void
}

export interface WindowSplitterConnection extends TerminalSliderConnection<WindowSplitterConfiguration> {}

export function createWindowSplitter(options: WindowSplitterOptions): FacadeConnection<WindowSplitterConnection> {
  return unwrap(tryCreateWindowSplitter(options))
}

export function tryCreateWindowSplitter(options: WindowSplitterOptions): Result<FacadeConnection<WindowSplitterConnection>> {
  return tryCreateTerminalSlider<WindowSplitterConfiguration>(options, toSplitterStep)
}

/** Of two areas that lie over each other the first one grows downwards, so there the keys move the line the way they point. */
const DOWNWARDS: Readonly<Record<string, SliderStep>> = {
  up: 'decrement', down: 'increment', 'page-up': 'page-down', 'page-down': 'page-up',
}

function toSplitterStep(key: string, { orientation }: WindowSplitterConfiguration): SliderStep | null {
  return (orientation === 'vertical' ? DOWNWARDS[key] : undefined) ?? toRangeStep(key)
}
