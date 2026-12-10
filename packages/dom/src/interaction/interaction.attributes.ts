import type { InteractionStateInput } from '@sectile/core/interaction';

export interface DisclosureAccessibilityOptions {
  /** Whether the disclosure renders as a native button; any other element is a silent marker. */
  readonly button: boolean;
  readonly expanded: boolean;
  readonly disabled?: boolean;
}
export interface DisclosureAccessibilityAttributes {
  readonly 'aria-expanded': 'true' | 'false' | undefined;
  readonly 'aria-disabled': 'true' | undefined;
  readonly 'aria-hidden': 'true' | undefined;
}

/** Native buttons expose disclosure state; non-button markers stay hidden from assistive technology. */
export function getDisclosureAccessibilityAttributes(options: DisclosureAccessibilityOptions): DisclosureAccessibilityAttributes {
  if (!options.button) return { 'aria-expanded': undefined, 'aria-disabled': undefined, 'aria-hidden': 'true' };
  return {
    'aria-expanded': options.expanded ? 'true' : 'false',
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-hidden': undefined,
  };
}

interface ValidationResult {
  readonly ok: boolean;
  readonly error?: { readonly message: string };
}

export interface DOMAttributeBinding {
  apply(values: Readonly<Record<string, string | number | undefined>>): void;
  disconnect(): void;
}

/** Update generated names while leaving authored label sources in place. */
export function projectAccessibleLabel(
  element: HTMLElement,
  owned: WeakMap<HTMLElement, string>,
  resolve: () => string | undefined,
): void {
  const current = element.getAttribute('aria-label');
  const previous = owned.get(element);
  if (element.getAttribute('aria-labelledby') !== null || (current !== null && current !== previous)) {
    if (current !== null && current === previous) element.removeAttribute('aria-label');
    owned.delete(element);
    return;
  }
  const next = resolve();
  if (next === undefined) {
    if (current !== null) element.removeAttribute('aria-label');
    owned.delete(element);
  } else {
    if (current !== next) element.setAttribute('aria-label', next);
    owned.set(element, next);
  }
}
/** Internal bounded part projection; restore only values still owned by this binding. */
export function createDOMAttributeBinding(input: HTMLElement): DOMAttributeBinding {
  let element: HTMLElement | undefined = input;
  const entries = new Map<string, { original: string | null; accepted: string | null }>();
  return {
    apply: values => {
      const target = element; if (!target) return;
      for (const [name, value] of Object.entries(values)) {
        if (element !== target) return;
        const accepted = value === undefined ? null : String(value), actual = target.getAttribute(name);
        if (element !== target) return;
        let entry = entries.get(name);
        if (!entry) { entry = { original: actual, accepted }; entries.set(name, entry); }
        else entry.accepted = accepted;
        if (actual === accepted) continue;
        if (accepted === null) target.removeAttribute(name); else target.setAttribute(name, accepted);
      }
    },
    disconnect: () => {
      const target = element; if (!target) return;
      element = undefined;
      let failed = false, first: unknown;
      try {
        for (const [name, entry] of entries) {
          try {
            if (target.getAttribute(name) !== entry.accepted) continue;
            if (entry.original === null) target.removeAttribute(name); else target.setAttribute(name, entry.original);
          } catch (error) { if (!failed) { failed = true; first = error; } }
        }
      } finally { entries.clear(); }
      if (failed) throw first;
    },
  };
}

/** Decorative markers stay silent; native disclosure buttons expose the owner's state. */
export function setDisclosureAccessibility(element: HTMLElement, expanded: boolean, disabled: boolean): void {
  const attributes = getDisclosureAccessibilityAttributes({ button: element.tagName === 'BUTTON', expanded, disabled });
  if (attributes['aria-hidden'] !== undefined) { element.setAttribute('aria-hidden', attributes['aria-hidden']); return; }
  element.removeAttribute('aria-hidden');
  element.setAttribute('aria-expanded', attributes['aria-expanded']!);
  setInteractionAttributes(element, { disabled }, true);
}

export function setInteractionAttributes(
  element: HTMLElement,
  interaction: InteractionStateInput,
  native = false,
  projectReadOnly = false,
): void {
  const disabled = interaction.disabled ?? false;
  if (disabled) element.setAttribute('aria-disabled', 'true');
  else (element as Partial<HTMLElement>).removeAttribute?.('aria-disabled');

  if (native && 'disabled' in element) {
    (element as HTMLButtonElement).disabled = disabled;
  }

  if (projectReadOnly) {
    const readOnly = interaction.readOnly ?? false;
    if (readOnly) element.setAttribute('aria-readonly', 'true');
    else (element as Partial<HTMLElement>).removeAttribute?.('aria-readonly');
    if ('readOnly' in element) (element as HTMLInputElement).readOnly = readOnly;
  }
}

export function setFieldValidity(
  input: HTMLInputElement,
  result: ValidationResult,
): void {
  const message = !result.ok ? result.error?.message ?? 'The value is invalid.' : '';
  input.setAttribute('aria-invalid', String(message.length > 0));
  (input as Partial<HTMLInputElement>).setCustomValidity?.(message);
}
