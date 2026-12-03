import {
  callWithAsyncErrorHandling, defineComponent, ErrorCodes, getCurrentInstance, h, onScopeDispose, shallowReadonly, shallowRef, toHandlerKey, toValue, watch,
  type Component, type MaybeRefOrGetter, type ShallowRef, type WatchStopHandle,
} from "vue";

export interface StateTransitionContext<State, Reason extends string = string> {
  readonly previous: State;
  readonly current: State;
  readonly reason: Reason;
}

export interface ValueEventContext<Value> {
  readonly value: Value;
}

export interface ErrorEventContext<Error> {
  readonly error: Error;
}

type EventMap<Events> = { [Name in keyof Events]: unknown[] };
type LibraryEventMap<Events> = {
  [Name in keyof Events]: Name extends `update:${string}` ? [value: unknown]
    : Name extends `change:${string}` ? [context: StateTransitionContext<unknown>]
    : Name extends `accept:${string}` ? [context: ValueEventContext<unknown>]
    : Name extends `reject:${string}` | `report:${string}` ? [context: ErrorEventContext<unknown>]
    : Name extends `${string}:${string}` ? [context: object]
    : never;
};
type EventName<Events> = Extract<keyof Events, string>;
type EventHandler<Args extends unknown[]> = (...args: Args) => void;
type EventValue<Args extends unknown[]> = Args extends [infer Value] ? Value
  : Readonly<Args> | (1 extends Args["length"] ? Args[0] : never);

export type ComponentEventListeners<Events> = Events extends unknown ? {
  [Name in EventName<Events> as `on${Capitalize<Name>}`]?: Events[Name] extends unknown[] ? EventHandler<Events[Name]> : never;
} : never;

export type ReplaceEventListeners<Props, OldKeys extends PropertyKey, Events> =
  Props extends unknown ? Omit<Props, OldKeys> & ComponentEventListeners<Events> : never;

export type ComponentWithEventListeners<Part, OldKeys extends PropertyKey, Events extends EventMap<Events>> =
  Part extends abstract new (...args: never[]) => infer Instance
    ? Instance extends { $props: infer Props }
      ? new () => Omit<Instance, "$props" | "$emit"> & { $props: ReplaceEventListeners<Props, OldKeys, Events> }
      : never
    : never;

export function valueEvent<Value>(value: Value): ValueEventContext<Value> {
  return { value };
}

export function errorEvent<Error>(error: Error): ErrorEventContext<Error> {
  return { error };
}

export function observeEventChange<Value, Reason extends string>(initial: Value, reason: Reason) {
  let previous = initial;
  return (current: Value): StateTransitionContext<Value, Reason> | undefined => {
    if (Object.is(previous, current)) return;
    const context = { previous, current, reason };
    previous = current;
    return context;
  };
}

type EventRoute = readonly [listener: string, toContext: (...args: never[]) => object | undefined];

function removeListener(bindings: Record<string, unknown>, key: string) {
  delete bindings[key];
  delete bindings[`${key}Once`];
}

export function omitComponentListeners(attrs: Record<string, unknown>, ...keys: `on${string}`[]) {
  const bindings = { ...attrs };
  for (const key of keys) removeListener(bindings, key);
  return bindings;
}

/** Connect an underlying control callback to the public component listener. */
export function forwardComponentEvents(routes: Record<string, EventRoute>) {
  const invoked = new Set<string>();
  return (attrs: Record<string, unknown>) => {
    const bindings = { ...attrs };
    for (const [original, [listener, toContext]] of Object.entries(routes)) {
      const handler = attrs[listener];
      const once = attrs[`${listener}Once`];
      removeListener(bindings, listener);
      removeListener(bindings, original);
      if (handler || once || listener.startsWith("onChange:")) {
        bindings[original] = (...args: never[]) => {
          const context = toContext(...args);
          if (context === undefined) return;
          const result = invokeListener(handler, context);
          if (!once || invoked.has(listener)) return result;
          invoked.add(listener);
          const onceResult = invokeListener(once, context);
          return result ?? onceResult;
        };
      }
    }
    return bindings;
  };
}

export function withForwardedComponentEvents<Part extends Component, OldKeys extends PropertyKey, Events extends EventMap<Events>>(
  component: Part,
  createRoutes: () => Record<string, EventRoute>,
  exposedKeys: readonly string[] = [],
): ComponentWithEventListeners<Part, OldKeys, Events> {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots, expose }) {
      const forward = forwardComponentEvents(createRoutes());
      if (!exposedKeys.length) return () => h(component, forward(attrs), slots);
      const root = shallowRef<Record<string, unknown>>();
      const exposed = {};
      for (const key of exposedKeys) {
        Object.defineProperty(exposed, key, { enumerable: true, get: () => root.value?.[key] });
      }
      expose(exposed);
      return () => h(component, { ...forward(attrs), ref: root }, slots);
    },
  }) as unknown as ComponentWithEventListeners<Part, OldKeys, Events>;
}

function invokeListener(handler: unknown, context: object): unknown {
  if (typeof handler === "function") return handler(context);
  if (Array.isArray(handler)) {
    let result: unknown;
    for (const listener of handler) result = invokeListener(listener, context);
    return result;
  }
}

export const componentEventSource: unique symbol = Symbol("componentEventSource");
declare const componentEventMap: unique symbol;

export interface ComponentEventSource<Events extends EventMap<Events>> {
  // Retain the map for inference through Vue's unwrapped template-ref types.
  readonly [componentEventMap]?: Events;
  readonly [componentEventSource]: <Name extends EventName<Events>>(
    name: Name,
    handler: EventHandler<Events[Name]>,
  ) => () => void;
}

/** 컴포넌트의 최신 이벤트를 읽기 전용 ref로 받습니다. 인자가 하나면 값을, 그 외에는 튜플을 담습니다. 대상이 바뀌면 값이 초기화됩니다. */
export function useComponentEvent<Events extends EventMap<Events>, Name extends EventName<NoInfer<Events>>>(
  target: MaybeRefOrGetter<ComponentEventSource<Events> | null | undefined>,
  name: Name,
): Readonly<ShallowRef<EventValue<Events[Name]> | undefined>>;
/** 이벤트 인자를 select에 전달하고 선택한 값이 달라질 때 ref를 갱신합니다. */
export function useComponentEvent<Events extends EventMap<Events>, Name extends EventName<NoInfer<Events>>, Selection>(
  target: MaybeRefOrGetter<ComponentEventSource<Events> | null | undefined>,
  name: Name,
  options: { select: (...args: NoInfer<Events>[Name]) => Selection },
): Readonly<ShallowRef<Selection | undefined>>;
/** 이벤트마다 콜백을 호출합니다. 구독은 대상 ref를 따르며 호출 스코프가 끝나면 해제됩니다. */
export function useComponentEvent<Events extends EventMap<Events>, Name extends EventName<NoInfer<Events>>>(
  target: MaybeRefOrGetter<ComponentEventSource<Events> | null | undefined>,
  name: Name,
  handler: EventHandler<NoInfer<Events>[Name]>,
): WatchStopHandle;
export function useComponentEvent<Events extends EventMap<Events>, Name extends EventName<NoInfer<Events>>>(
  target: MaybeRefOrGetter<ComponentEventSource<Events> | null | undefined>,
  name: Name,
  observer?: EventHandler<Events[Name]> | { select: (...args: Events[Name]) => unknown },
): Readonly<ShallowRef<unknown>> | WatchStopHandle {
  const latest = typeof observer === "function" ? undefined : shallowRef<unknown>();
  const select = typeof observer === "function" ? undefined : observer?.select;
  const stop = watch(() => toValue(target), (instance, _, onCleanup) => {
    if (instance) {
      let listening = true;
      const handler = typeof observer === "function" ? observer : (...args: Events[Name]) => {
        const next = select ? select(...args) : args.length === 1 ? args[0] : Object.freeze(args);
        if (listening && latest) latest.value = next;
      };
      const unsubscribe = instance[componentEventSource](name, handler);
      onCleanup(() => {
        listening = false;
        unsubscribe();
      });
    }
    if (latest) latest.value = undefined;
  }, { immediate: true, flush: "sync" });
  return latest ? shallowReadonly(latest) : stop;
}

export function createComponentEvents<Events extends EventMap<Events>>(
  ..._contract: Events extends LibraryEventMap<Events> ? [] : [never]
) {
  const instance = getCurrentInstance();
  if (!instance) throw new TypeError("Component events require a component setup scope.");
  const emitVue = instance.emit;

  type Subscriptions = { [Name in EventName<Events>]?: Set<EventHandler<Events[Name]>> };
  const subscriptions: Subscriptions = Object.create(null);
  const pending: (() => void)[] = [];
  let publishing = false;
  let active = true;

  const source: ComponentEventSource<Events> = {
    [componentEventSource]<Name extends EventName<Events>>(name: Name, handler: EventHandler<Events[Name]>) {
      if (!active) return () => {};
      const handlers = subscriptions[name] ??= new Set();
      const subscription: EventHandler<Events[Name]> = (...args) => handler(...args);
      handlers.add(subscription);
      return () => { handlers.delete(subscription); };
    },
  };

  onScopeDispose(() => {
    active = false;
    for (const name of Object.keys(subscriptions) as EventName<Events>[]) subscriptions[name]?.clear();
  });

  function emit<Name extends EventName<Events>>(name: Name, ...args: Events[Name]) {
    if (!active) return;
    const handlers = subscriptions[name];
    const recipients = handlers ? [...handlers] : [];
    pending.push(() => {
      emitVue(name, ...args);
      for (const handler of recipients) {
        if (active && handlers?.has(handler)) {
          callWithAsyncErrorHandling(handler, instance, ErrorCodes.COMPONENT_EVENT_HANDLER, args);
        }
      }
    });
    // Deliver the same order to both channels when a listener triggers another event.
    if (publishing) return;
    publishing = true;
    try {
      for (const dispatch of pending) {
        if (!active) break;
        dispatch();
      }
    } finally {
      pending.length = 0;
      publishing = false;
    }
  }

  const hasListeners = (name: EventName<Events>) => {
    const props = instance.vnode.props;
    const key = toHandlerKey(name);
    return Boolean(subscriptions[name]?.size || props?.[key] || props?.[`${key}Once`]);
  };

  return { source, emit, hasListeners };
}
