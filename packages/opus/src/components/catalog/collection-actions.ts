import {
  computed, inject, onScopeDispose, provide, watch, type ComponentPublicInstance, type InjectionKey,
} from "vue";
import type { ActionBinding, ActionSource } from "../headless/action-binding";
import { createDOMActionSource } from "../headless/action-source";

export type CollectionActions = Readonly<Record<string, ActionBinding>>;
type Item = { source: ActionSource; isLink: () => boolean };
const key: InjectionKey<ReturnType<typeof provideCollectionActions>> = Symbol("CollectionActions");

export function actionElement(instance: Element | ComponentPublicInstance | null | undefined): HTMLElement | undefined {
  const element: unknown = instance && "$el" in instance ? instance.$el : instance;
  return element && typeof HTMLElement !== "undefined" && element instanceof HTMLElement ? element : undefined;
}

export function provideCollectionActions(getActions: () => CollectionActions | undefined, closes = false) {
  const items = new Map<string, Item>();
  let trigger: HTMLElement | undefined;
  let triggerDisplaysFeedback = false;
  const pending = computed(() => Object.values(getActions() ?? {}).some(action => action.pending.value));

  function action(value: string) {
    const actions = getActions();
    return actions && Object.hasOwn(actions, value) ? actions[value] : undefined;
  }

  const scope = {
    action,
    pending,
    setTrigger(target: HTMLElement | undefined, displaysFeedback: boolean) {
      trigger = target;
      triggerDisplaysFeedback = displaysFeedback;
    },
    register(value: string, target: () => HTMLElement | undefined, isLink: () => boolean, displaysFeedback: () => boolean) {
      const item: Item = {
        isLink,
        source: createDOMActionSource({
          focusTarget: () => closes ? trigger : target(),
          feedbackTarget: () => closes ? (triggerDisplaysFeedback ? trigger : undefined) : (displaysFeedback() ? target() : undefined),
        }),
      };
      items.set(value, item);
      return () => { if (items.get(value) === item) items.delete(value); };
    },
    invoke(value: string) {
      const item = items.get(value);
      if (!item?.isLink()) return action(value)?.invoke(item?.source);
    },
  };
  provide(key, scope);
  return scope;
}

export function useCollectionActionItem(
  value: () => string,
  target: () => HTMLElement | undefined,
  isLink: () => boolean,
  displaysFeedback: () => boolean,
) {
  const scope = inject(key, undefined);
  if (scope) {
    const stop = watch(value, (id, _, onCleanup) => {
      onCleanup(scope.register(id, target, isLink, displaysFeedback));
    }, { immediate: true, flush: "sync" });
    onScopeDispose(stop);
  }
  return computed(() => isLink() ? undefined : scope?.action(value()));
}
