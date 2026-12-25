/**
 * Tells the application once of each new state. `revision` reads the revision that is accepted now. The owner may
 * answer a notice inside the event that caused it, and then the outer event has nothing left to tell.
 */
export function createPublication(revision: () => number, onUpdate: (() => void) | undefined): () => void {
  let published = revision()
  return () => {
    const current = revision()
    if (current === published) return
    published = current
    onUpdate?.()
  }
}
