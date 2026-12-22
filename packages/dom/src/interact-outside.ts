export function isEventInside(event: Event, element: Element): boolean {
  const path = event.composedPath?.()
  if (path?.includes(element) === true) return true
  const target = event.target
  if (target === null) return false
  try {
    return element === target || element.contains(target as Node)
  } catch {
    return false
  }
}
