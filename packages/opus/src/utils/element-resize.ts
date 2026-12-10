export function createResizeTargets(onResize: () => void, options?: ResizeObserverOptions) {
  const observed = new Set<Element>();
  let document: Document | undefined;
  let observer: ResizeObserver | undefined;

  function disconnect() {
    observer?.disconnect();
    observer = undefined;
    document = undefined;
    observed.clear();
  }

  function setTargets(targets: readonly (Element | null | undefined)[]) {
    const next = new Set(targets.filter((target): target is Element => target != null));
    const owner = next.values().next().value?.ownerDocument;
    if (owner !== document) {
      disconnect();
      document = owner;
    }
    const Resize = document?.defaultView?.ResizeObserver;
    if (typeof Resize !== "function") return;

    observer ??= new Resize((entries, source) => {
      if (observer === source && entries.some(entry => observed.has(entry.target))) onResize();
    });
    for (const target of observed) {
      if (next.has(target)) continue;
      observer.unobserve(target);
      observed.delete(target);
    }
    for (const target of next) {
      if (observed.has(target)) continue;
      observer.observe(target, options);
      observed.add(target);
    }
  }

  return { setTargets, disconnect };
}
