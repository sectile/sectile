import {
  callWithAsyncErrorHandling, ErrorCodes, getCurrentInstance, onScopeDispose, shallowReadonly, shallowRef, type ShallowRef,
} from "vue";
import type { ComponentDefinition, ComponentProps, ResolveComponent } from "./component-types";

export interface StateTransitionContext<State, Reason extends string = string> {
  readonly previous: State;
  readonly current: State;
  readonly reason: Reason;
}

type TransitionMap<Transitions> = { [Name in keyof Transitions]: StateTransitionContext<unknown> };

export type ComponentTransition<Transitions extends TransitionMap<Transitions>> = {
  [Name in keyof Transitions & string]: Transitions[Name] & { readonly name: Name };
}[keyof Transitions & string];

/** 컴포넌트의 transition prop에 전달하는 콜백입니다. 이름으로 상태별 데이터를 구분합니다. */
export type TransitionHandler<Transitions extends TransitionMap<Transitions>> = (change: ComponentTransition<Transitions>) => void;

export function observeTransitionChange<Value, Reason extends string>(initial: Value, reason: Reason) {
  let previous = initial;
  return (current: Value): StateTransitionContext<Value, Reason> | undefined => {
    if (Object.is(previous, current)) return;
    const change = { previous, current, reason };
    previous = current;
    return change;
  };
}

export function createTransitionReporter<Transitions extends TransitionMap<Transitions>>(
  getHandler: () => TransitionHandler<Transitions> | undefined,
) {
  const instance = getCurrentInstance();
  const pending: ComponentTransition<Transitions>[] = [];
  let reporting = false;
  let active = true;
  onScopeDispose(() => { active = false; });

  return (...changes: ComponentTransition<Transitions>[]): void => {
    if (!active || !changes.length) return;
    pending.push(...changes);
    if (reporting) return;
    reporting = true;
    try {
      // Deliver the current batch before a callback's reentrant changes.
      for (const change of pending) {
        if (!active) break;
        const handler = getHandler();
        if (handler) callWithAsyncErrorHandling(handler, instance, ErrorCodes.COMPONENT_EVENT_HANDLER, [change]);
      }
    } finally {
      pending.length = 0;
      reporting = false;
    }
  };
}

type NamedTransition = StateTransitionContext<unknown> & { readonly name: string };
type TransitionOf<Props> = Props extends { transition?: (change: infer Change) => void } ? Extract<Change, NamedTransition> : never;
// Read a declared setup prop without instantiating the component's public instance and its global components.
type ComponentChange<Source, Component = ResolveComponent<Source>> = Component extends {
  setup?: (props: infer Props, ...args: never[]) => unknown;
} ? TransitionOf<Props> : TransitionOf<ComponentProps<Component>>;
type TransitionSource = string | ComponentDefinition;
type CheckTransition<Source, Name extends string | undefined = undefined> =
  [ComponentChange<Source>] extends [never] ? [never]
    : Exclude<Name, ComponentChange<Source>["name"] | undefined> extends never ? [] : [never];
type TransitionObservation<Change, Name extends string> = {
  latest: Readonly<ShallowRef<Extract<Change, { name: Name }> | undefined>>;
  transition: (change: Change) => void;
};

/** transition은 컴포넌트 prop에 연결합니다. latest에는 모든 전이 중 마지막 전이 또는 지정한 상태의 마지막 전이가 담깁니다. */
export function useComponentTransition<const Source extends TransitionSource>(
  component: Source,
  ...check: CheckTransition<NoInfer<Source>>
): TransitionObservation<ComponentChange<Source>, string>;
export function useComponentTransition<const Source extends TransitionSource, const Name extends string | undefined>(
  component: Source,
  name: Name,
  ...check: CheckTransition<NoInfer<Source>, NoInfer<Name>>
): TransitionObservation<ComponentChange<Source>, undefined extends Name ? string : Extract<Name, string>>;
export function useComponentTransition(_component: TransitionSource, name?: string) {
  const latest = shallowRef<NamedTransition>();
  return {
    latest: shallowReadonly(latest),
    transition(change: NamedTransition) {
      if (name === undefined || change.name === name) latest.value = change;
    },
  };
}
