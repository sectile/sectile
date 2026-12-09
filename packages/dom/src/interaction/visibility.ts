export interface HiddenBinding {
  setHidden(hidden: boolean, isCurrent?: () => boolean): void;
  disconnect(): void;
}

export function createHiddenBinding(element: HTMLElement): HiddenBinding {
  const previous = hiddenAttribute(element);
  let applied: string | null | undefined;
  let active = true;
  return Object.freeze({
    setHidden(hidden: boolean, isCurrent?: () => boolean): void {
      if (!active || isCurrent?.() === false) return;
      element.hidden = hidden;
      if (!active || isCurrent?.() === false) return;
      if (hidden) element.setAttribute('hidden', '');
      else element.removeAttribute('hidden');
      if (!active || isCurrent?.() === false) return;
      applied = hiddenAttribute(element);
    },
    disconnect(): void {
      if (!active) return;
      active = false;
      if (applied !== undefined && hiddenAttribute(element) === applied) {
        element.hidden = previous !== null;
        if (previous === null) element.removeAttribute('hidden');
        else element.setAttribute('hidden', previous);
      }
      applied = undefined;
    },
  });
}

/** A closed panel's hidden projection; `until-found` lets find-in-page reveal it. */
export type HiddenValue = boolean | 'until-found';

/** Browsers without `until-found` treat any `hidden` value as hidden. */
export function applyHiddenValue(element: HTMLElement, value: HiddenValue): void {
  if (value === 'until-found') element.setAttribute('hidden', 'until-found');
  else element.hidden = value;
}

/**
 * Run `restore` once the browser finishes revealing a `hidden="until-found"`
 * element after `beforematch`. The reveal itself is not cancelable, so an owner
 * that refuses to open re-applies its closed projection here, before paint.
 * Returns a cancel for teardown or a newer reveal.
 */
export function afterFoundReveal(element: HTMLElement, restore: () => void): () => void {
  let pending = true;
  let observer: MutationObserver | undefined;
  const run = (): void => {
    if (!pending) return;
    pending = false;
    observer?.disconnect();
    restore();
  };
  const Observer = element.ownerDocument?.defaultView?.MutationObserver;
  if (typeof Observer === 'function') {
    observer = new Observer(run);
    observer.observe(element, { attributes: true, attributeFilter: ['hidden'] });
  } else queueMicrotask(run);
  return () => { pending = false; observer?.disconnect(); };
}

export interface FoundRevealOptions {
  /** Request opening through the owner's semantic event. */
  readonly open: () => void;
  /** The owner's accepted state after the request. */
  readonly isOpen: () => boolean;
  /** Re-apply the closed projection after a refused reveal. */
  readonly restore: () => void;
}

/**
 * Translate a find-in-page match on a `hidden="until-found"` element into the
 * owner's open request. Core and controlled owners decide; a refusal restores
 * the closed projection once the browser's reveal completes.
 */
export function connectFoundReveal(element: HTMLElement, options: FoundRevealOptions): () => void {
  let cancel: (() => void) | undefined;
  const beforeMatch = (event: Event): void => {
    // A nested until-found owner's match bubbles through; it is not this element's.
    if (event.target !== element) return;
    cancel?.(); cancel = undefined;
    options.open();
    if (options.isOpen()) return;
    // A controlled owner may accept after the request returns; check again at restore time.
    cancel = afterFoundReveal(element, () => { cancel = undefined; if (!options.isOpen()) options.restore(); });
  };
  element.addEventListener('beforematch', beforeMatch);
  return () => {
    element.removeEventListener('beforematch', beforeMatch);
    cancel?.(); cancel = undefined;
  };
}

function hiddenAttribute(element: HTMLElement): string | null {
  const getAttribute = element.getAttribute;
  return typeof getAttribute === 'function'
    ? getAttribute.call(element, 'hidden')
    : element.hidden ? '' : null;
}
