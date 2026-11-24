import type { ActionSource } from "./action-binding";
import type { ComponentPublicInstance } from "vue";

interface DOMActionTargets {
  focusTarget?: () => HTMLElement | null | undefined;
  feedbackTarget?: () => HTMLElement | null | undefined;
}

const domTargets = new WeakMap<ActionSource, DOMActionTargets>();

export function createDOMActionSource(targets: DOMActionTargets): ActionSource {
  const source = { id: Symbol() };
  domTargets.set(source, targets);
  return source;
}

export function actionSourceElement(source: ActionSource | undefined, kind: keyof DOMActionTargets) {
  const element = source && domTargets.get(source)?.[kind]?.();
  return element?.isConnected ? element : undefined;
}

export function actionElement(instance: Element | ComponentPublicInstance | null | undefined): HTMLElement | undefined {
  const element: unknown = instance && "$el" in instance ? instance.$el : instance;
  return element && typeof HTMLElement !== "undefined" && element instanceof HTMLElement ? element : undefined;
}
