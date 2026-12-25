import type { StableID } from '@sectile/core'
import { stableIDFromToken } from './token.js'

/** The registered element that holds the target; stale or caller-written data markers do not confer ownership. */
export function findDelegatedElement(target: EventTarget | null, root: HTMLElement, owners: WeakMap<HTMLElement, unknown>): HTMLElement | null {
  let element = target as HTMLElement | null
  while (element && element !== root) {
    if (owners.has(element)) return element
    element = element.parentElement ?? null
  }
  return null
}

export function findDelegatedIdentity<ID>(target: EventTarget | null, root: HTMLElement, owners: WeakMap<HTMLElement, ID>): ID | null {
  const element = findDelegatedElement(target, root, owners)
  return element === null ? null : owners.get(element) as ID
}

export function isNativeInteractionTarget(target: EventTarget | null): boolean {
  return (target as HTMLElement | null)?.matches?.('input,textarea,select,button,a[href],[contenteditable]:not([contenteditable="false"]),[role="textbox"]') === true
}

export function findDelegatedID(
  target: EventTarget | null,
  root: HTMLElement,
  key: string,
): string | null {
  let element = target as HTMLElement | null
  while (element != null && element !== root) {
    const id = element.dataset?.[key]
    if (id !== undefined) return id
    element = element.parentElement ?? null
  }
  return root.dataset[key] ?? null
}

export function findDelegatedStableID(
  target: EventTarget | null,
  root: HTMLElement,
  key: string,
): StableID | null {
  const token = findDelegatedID(target, root, key)
  return token === null ? null : stableIDFromToken(token)
}
