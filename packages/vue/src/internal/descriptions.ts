/**
 * What describes an element: its own description, then what the control or the field around it says. Every element that
 * has both joins them, so that a hint of its own never hides the message of the field.
 */
export function joinDescriptions(own: unknown, said: unknown): string | undefined {
  return [...new Set([own, said].flatMap(ids => typeof ids === 'string' ? ids.split(/\s+/u) : []))].filter(Boolean).join(' ') || undefined
}
