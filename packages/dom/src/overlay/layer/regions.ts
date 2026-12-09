/**
 * Persistent regions, such as a toast viewport, that a top-layer layer host
 * paints above its hosted layers. Kept apart from the layer manager so a
 * region owner does not load layer admission.
 */
interface RegionRegistry {
  readonly regions: HTMLElement[];
  paint: (() => void) | undefined;
}

const registries = new WeakMap<object, RegionRegistry>();

function registryFor(key: object): RegionRegistry {
  let registry = registries.get(key);
  if (registry === undefined) {
    registry = { regions: [], paint: undefined };
    registries.set(key, registry);
  }
  return registry;
}

/** Register `element` for its document; the returned release is idempotent. */
export function attachTopLayerRegion(element: HTMLElement): () => void {
  const registry = registryFor(element.ownerDocument ?? element);
  registry.regions.push(element);
  registry.paint?.();
  let attached = true;
  return () => {
    if (!attached) return;
    attached = false;
    registry.regions.splice(registry.regions.indexOf(element), 1);
    registry.paint?.();
  };
}

/** A moved region left the top layer when it was removed; paint it back. */
export function repaintTopLayerRegion(element: HTMLElement): void {
  registries.get(element.ownerDocument ?? element)?.paint?.();
}

/** The document's layer manager reads regions in attachment order and repaints on change. */
export function connectTopLayerRegions(key: object, paint: () => void): readonly HTMLElement[] {
  const registry = registryFor(key);
  registry.paint = paint;
  return registry.regions;
}
