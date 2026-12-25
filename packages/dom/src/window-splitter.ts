import type { Result } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { tryCreateSlider, type SliderConfiguration, type SliderConnection, type SliderOptions } from './slider.js'

/** What an application can change while the splitter is in use. What it leaves out takes its default. */
export type WindowSplitterConfiguration = Omit<SliderConfiguration, 'readOnly'>
/** `root` is the separator, and `track` the element that holds both areas. */
export type WindowSplitterOptions = Omit<SliderOptions, 'role' | 'readOnly' | 'track'> & { readonly track: HTMLElement }
export type WindowSplitterConnection = SliderConnection

export function createWindowSplitter(options: WindowSplitterOptions): FacadeConnection<WindowSplitterConnection> {
  return unwrap(tryCreateWindowSplitter(options))
}

export function tryCreateWindowSplitter(options: WindowSplitterOptions): Result<FacadeConnection<WindowSplitterConnection>> {
  return tryCreateSlider({ ...options, role: 'separator' })
}
