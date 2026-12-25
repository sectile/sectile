import { h, inject, provide, type InjectionKey, type VNode, type VNodeChild } from 'vue'
import { Primitive, renderPrimitive, type PrimitiveAs } from '../primitive.js'

export interface PartContract {
  readonly scope: string
  readonly parts: Readonly<Record<string, string>>
}

const partContractKey: InjectionKey<PartContract> = Symbol('SectilePartContract')

export function providePartContract(scope: string, parts: Readonly<Record<string, string>> = {}): void {
  provide(partContractKey, { scope, parts })
}

export function usePartContract(defaultScope: string, defaultPart: string): PartContract & { readonly part: string } {
  const contract = inject(partContractKey, undefined)
  if (contract === undefined) return { scope: defaultScope, parts: {}, part: defaultPart }
  return { ...contract, part: contract.parts[defaultPart] ?? defaultPart }
}

/**
 * The disabled state of a trigger. A disabled root disables it; otherwise what the caller or an adopted child wrote
 * stays in effect.
 */
export function triggerDisabledAttributes(disabled: boolean): { readonly disabled?: true; readonly 'aria-disabled'?: 'true' } {
  return disabled ? { disabled: true, 'aria-disabled': 'true' } : {}
}

export function renderNamedPart(
  props: { readonly as: PrimitiveAs; readonly asChild: boolean },
  attrs: Readonly<Record<string, unknown>>,
  slots: Readonly<Record<string, (() => VNodeChild) | undefined>> | undefined,
  resolveName: (emptyAdoptedButton: boolean) => string | undefined,
): VNodeChild {
  const projectName = (attributes: Readonly<Record<string, unknown>>, emptyAdoptedButton = false) => {
    if (attributes['aria-label'] !== undefined || attributes['aria-labelledby'] !== undefined) return attributes
    const name = resolveName(emptyAdoptedButton)
    return name === undefined ? attributes : { ...attributes, 'aria-label': name }
  }
  if (!props.asChild) return h(Primitive, { ...projectName(attrs), as: props.as }, slots)
  const { elementRef, ...adopted } = attrs
  return h(Primitive, { asChild: true, ...(typeof elementRef === 'function' ? { elementRef: elementRef as (node: unknown) => void } : {}) }, {
    default: () => {
      // Vue normalizes the original slot output before the owning part forwards it.
      const children = (slots?.['default']?.() ?? []) as VNode[]
      const child = children.length === 1 ? children[0] : undefined
      const content = child?.children
      const emptyButton = child?.type === 'button' && (content == null
        || (typeof content === 'string' ? content.trim() === '' : Array.isArray(content) && content.length === 0))
      return renderPrimitive(props, adopted, { default: () => children }, attributes => projectName(attributes, emptyButton))
    },
  })
}
