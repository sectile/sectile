import { defineComponent, getCurrentInstance, h, onScopeDispose, shallowRef, toHandlerKey, type Component } from "vue";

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

export function createComponentEvents<Events extends EventMap<Events>>(
  ..._contract: Events extends LibraryEventMap<Events> ? [] : [never]
) {
  const instance = getCurrentInstance();
  if (!instance) throw new TypeError("Component events require a component setup scope.");
  const emitVue = instance.emit;
  const pending: (() => void)[] = [];
  let publishing = false;
  let active = true;

  onScopeDispose(() => { active = false; });

  function emit<Name extends EventName<Events>>(name: Name, ...args: Events[Name]) {
    if (!active) return;
    pending.push(() => emitVue(name, ...args));
    // Finish notifying the current listeners before dispatching a reentrant event.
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
    return Boolean(props?.[key] || props?.[`${key}Once`]);
  };

  return { emit, hasListeners };
}
