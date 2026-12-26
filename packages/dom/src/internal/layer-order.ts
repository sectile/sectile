/**
 * Which overlay of a document is on top. The layer manager writes it, and whoever has no layer of its own reads it: a
 * menu that is a part of the page leaves a press alone that belongs to an overlay opened from its submenu. It stands
 * below both, so such a menu does not load the layers.
 */
const readers = new WeakMap<object, () => number>()

/** The layer manager of a document answers with the number of the topmost overlay, or 0 without one. */
export function connectLayerOrder(key: object, top: () => number): void { readers.set(key, top) }

/** The number of the topmost overlay in the document of an element. An overlay that opens later has a higher one. */
export function topLayerOf(element: HTMLElement): number { return readers.get(element.ownerDocument ?? element)?.() ?? 0 }
