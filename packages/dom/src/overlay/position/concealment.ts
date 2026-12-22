/**
 * The only writer of an overlay surface's inline `visibility`. Several owners may conceal one surface, such as its
 * position engine and a hidden ancestor, and it shows again when none of them does.
 */
export interface ConcealmentLease {
  /** True when the surface's style changed. */
  set(active: boolean): boolean
  release(): void
}

interface ConcealmentState {
  /** The caller's own value, restored by the last release. */
  readonly previous: string
  owners: number
  active: number
  applied: string | undefined
}

const states = new WeakMap<HTMLElement, ConcealmentState>()

export function acquireConcealment(element: HTMLElement): ConcealmentLease {
  let target: HTMLElement | undefined = element
  const state = states.get(element) ?? {
    previous: element.style.getPropertyValue('visibility'), owners: 0, active: 0, applied: undefined,
  }
  states.set(element, state)
  state.owners++
  let active = false
  const write = (node: HTMLElement, value: string): boolean => {
    if (node.style.getPropertyValue('visibility') === value) return false
    if (value === '') node.style.removeProperty('visibility')
    else node.style.setProperty('visibility', value)
    return true
  }
  const project = (node: HTMLElement): boolean => {
    state.applied = state.active > 0 ? 'hidden' : ''
    return write(node, state.applied)
  }
  return {
    set(next) {
      if (target === undefined) return false
      if (active !== next) {
        active = next
        state.active += next ? 1 : -1
      }
      return project(target)
    },
    release() {
      const node = target
      if (node === undefined) return
      target = undefined
      if (active) state.active--
      state.owners--
      if (state.owners > 0) { if (state.applied !== undefined) project(node); return }
      states.delete(node)
      // A value written by someone else since is theirs to keep.
      if (state.applied !== undefined && node.style.getPropertyValue('visibility') === state.applied) write(node, state.previous)
    },
  }
}
