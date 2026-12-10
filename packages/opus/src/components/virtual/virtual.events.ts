import { defineComponent, h, shallowRef, type Component } from 'vue'
import { usesAsChild } from '../shared/control.attributes'

export function namedVirtualScrollport(attrs: Readonly<Record<string, unknown>>) {
  const name = attrs['aria-label'] ?? attrs['aria-labelledby']
  if (typeof name !== 'string' || !name.trim() || (attrs['as'] !== undefined && attrs['as'] !== 'div') || usesAsChild(attrs)) return {}
  if (attrs['role'] !== undefined && attrs['role'] !== 'region') return {}
  const ownScrollport = attrs['scrollport'] === undefined || attrs['scrollport'] === 'root'
  return {
    role: 'region',
    ...(ownScrollport && attrs['tabindex'] === undefined && attrs['tabIndex'] === undefined ? { tabindex: 0 } : {}),
  }
}

// The root's planChange, stateChange and error events reach the author unchanged.
export function withNamedScrollport(root: Component, exposedKeys: readonly string[]) {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots, expose }) {
      const instance = shallowRef<Record<string, unknown>>()
      const exposed = {}
      for (const key of exposedKeys) {
        Object.defineProperty(exposed, key, { enumerable: true, get: () => instance.value?.[key] })
      }
      expose(exposed)
      return () => h(root, { ...attrs, ...namedVirtualScrollport(attrs), ref: instance }, slots)
    },
  })
}
