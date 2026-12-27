import { cloneVNode, getCurrentInstance, type VNode, type VNodeChild } from 'vue'

/** Vue keeps the scopes of a slot on the node and does not declare them. */
type ScopedVNode = VNode & { readonly slotScopeIds?: readonly string[] | null }

/**
 * The attributes with which Vue marks the root of a component, so that the scoped styles of the template that uses it reach
 * the root. Vue marks nothing where a component renders several roots. Such a component gives these attributes to the element
 * that takes its `class`. Read them while the component renders.
 */
export function templateScope(): Readonly<Record<string, ''>> | undefined {
  let scope: Record<string, ''> | undefined
  for (let instance = getCurrentInstance(); instance; instance = instance.parent) {
    const vnode = instance.vnode as ScopedVNode
    if (vnode.scopeId) (scope ??= {})[vnode.scopeId] = ''
    for (const id of vnode.slotScopeIds ?? []) (scope ??= {})[id] = ''
    // The component around this one passes its own scope on only when this one is its whole content.
    if (instance.parent?.subTree !== vnode) break
  }
  return scope
}

/** The root of a control with the inputs that submit its value, which stand beside it. */
export function withSubmission(root: VNode, ...inputs: VNode[]): VNodeChild {
  const scope = templateScope()
  return [scope ? cloneVNode(root, scope) : root, ...inputs]
}
