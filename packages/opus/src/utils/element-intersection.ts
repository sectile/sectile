type IntersectionListener = (entries: readonly IntersectionObserverEntry[]) => void;
type IntersectionOptions = Pick<IntersectionObserverInit, "root" | "rootMargin" | "threshold">;
type View = Window & typeof globalThis;

const viewportObservers = new WeakMap<Document, ReturnType<typeof createViewportObserver>>();

function createViewportObserver(view: View) {
  const listeners = new Map<Element, IntersectionListener>();
  const observed = new WeakSet<Element>();
  const observer = new view.IntersectionObserver(entries => {
    const batches = new Map<Element, IntersectionObserverEntry[]>();
    for (const entry of entries) {
      if (!listeners.has(entry.target)) continue;
      const batch = batches.get(entry.target);
      if (batch) batch.push(entry);
      else batches.set(entry.target, [entry]);
    }
    for (const [target, batch] of batches) {
      try {
        listeners.get(target)?.(batch);
      } catch (error) {
        if (typeof view.reportError === "function") view.reportError(error);
        else queueMicrotask(() => { throw error; });
      }
    }
  });
  return { observer, listeners, observed };
}

function observeTarget(view: View, target: Element, listener: IntersectionListener, options: IntersectionOptions) {
  let active = true;
  const observer = new view.IntersectionObserver(entries => {
    if (active) listener(entries);
  }, options);
  observer.observe(target);
  return () => {
    if (!active) return;
    active = false;
    observer.disconnect();
  };
}

export function observeElementIntersection(target: Element, listener: IntersectionListener, options: IntersectionOptions = {}) {
  const document = target.ownerDocument;
  const view = document.defaultView;
  if (typeof view?.IntersectionObserver !== "function") return;

  if (options.root != null || options.rootMargin !== undefined || (options.threshold !== undefined && options.threshold !== 0)) {
    return observeTarget(view, target, listener, options);
  }

  const viewport = viewportObservers.get(document) ?? createViewportObserver(view);
  // Give each repeat registration its own initial entry. The old observation may still have queued entries.
  if (viewport.observed.has(target)) return observeTarget(view, target, listener, options);
  viewport.observed.add(target);
  viewport.listeners.set(target, listener);
  viewportObservers.set(document, viewport);
  viewport.observer.observe(target);
  return () => {
    if (!viewport.listeners.delete(target)) return;
    if (viewport.listeners.size) viewport.observer.unobserve(target);
    else {
      viewport.observer.disconnect();
      viewportObservers.delete(document);
    }
  };
}
