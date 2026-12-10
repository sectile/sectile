import { computed, markRaw, toValue, type InjectionKey, type MaybeRefOrGetter, type Ref } from "vue";

export interface ActionSource {
  readonly id: symbol;
}

export interface ActionBinding {
  readonly pending: Readonly<Ref<boolean>>;
  readonly canInvoke: Readonly<Ref<boolean>>;
  invoke(source?: ActionSource): void | PromiseLike<unknown>;
}

export const actionFeedback: InjectionKey<Readonly<Ref<boolean>>> = Symbol("ActionFeedback");

export function useActionBinding(options: {
  pending: MaybeRefOrGetter<boolean>;
  canInvoke?: MaybeRefOrGetter<boolean>;
  invoke(source?: ActionSource): void | PromiseLike<unknown>;
}): ActionBinding {
  const pending = computed(() => toValue(options.pending));
  const canInvoke = computed(() => toValue(options.canInvoke) ?? true);
  return markRaw({
    pending,
    canInvoke,
    invoke(source) {
      if (canInvoke.value) return options.invoke(source);
    },
  });
}
