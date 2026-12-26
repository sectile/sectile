import { inject, type InjectionKey } from 'vue'
import type { ControlSize } from '../shared/control.style'

/** The size that a popup menu was given, for its trigger and its content wherever the application puts them. */
export const menuSizeKey: InjectionKey<() => ControlSize | undefined> = Symbol('UIMenuSize')

export function useMenuSize(): () => ControlSize | undefined {
  return inject(menuSizeKey, () => undefined, false)
}
