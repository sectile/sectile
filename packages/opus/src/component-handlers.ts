import type { FormSchema, FormSchemaOutput } from "@sectile/vue/form";
import { shallowReadonly, shallowRef, toHandlerKey, type ShallowRef, type VNodeProps } from "vue";
import type { ComponentProps, ComponentSource, NamedKeysOnly, ResolveComponent } from "./component-types";
import type { FormSubmissionHandler } from "./components/form/form-events";
import type { Form } from "./library-exports";

type Handler = (...args: never[]) => unknown;
type ListenerKey<Name extends string> = `on${Capitalize<Name>}`;
type EventName<Key> = Key extends `on${infer Name}` ? Uncapitalize<Name> : never;
type ListenerWithIgnoredReturn<Value extends Handler> = (...args: Parameters<Value>) => unknown;
// Contextualize ignored returns as unknown to avoid inference cycles in generated Vue templates.
type ListenerSignature<Value> = Value extends Handler
  ? ListenerWithIgnoredReturn<Value> extends Value ? ListenerWithIgnoredReturn<Value> : Value
  : never;
type DeclaredHandler<Value> = 0 extends (1 & Value) ? never : ListenerSignature<Value>;

// A listener shared by alternative prop shapes must accept each shape's payload.
type Listener<Props, Key extends keyof Props> = (
  Props extends unknown ? (handler: DeclaredHandler<Props[Key]>) => void : never
) extends (handler: infer Value) => void ? Value : never;

type ListenerProps<Props> = [Props] extends [never] ? {} : {
  [Key in Exclude<keyof Props & `on${Capitalize<string>}`, keyof VNodeProps | "on"> as
    [Listener<Props, Key>] extends [never] ? never : EventName<Key>]?: Listener<Props, Key>;
};
type EmptyHandlers = Record<PropertyKey, never>;
type Listeners<Source> = ListenerProps<NamedKeysOnly<ComponentProps<ResolveComponent<Source>>>>;

/** Event handlers keyed by the event names declared by a local or registered component. */
export type ComponentHandlers<Source extends ComponentSource> =
  keyof Listeners<Source> extends never ? EmptyHandlers : Listeners<Source>;

type ListenerBindings<Handlers> = {
  [Name in keyof Handlers as Name extends string ? ListenerKey<Name> : never]: Handlers[Name];
};

type ExtraKeys<Actual, Expected> = Actual extends unknown ? Exclude<keyof Actual, keyof Expected> : never;
// Apply exactness after contextual typing has inferred the callbacks.
type CheckKeys<Actual, Expected> = ExtraKeys<Actual, Expected> extends never ? [] : [never];

type FormValues<Schema> = Schema extends FormSchema<object, object> ? FormSchemaOutput<Schema> : Record<string, unknown>;

/** 세 번째 인자의 submit은 Form의 검증된 값을 처리합니다. schema는 제출값 타입을 추론하는 데 사용합니다. */
export function defineComponentHandlers<
  Handlers extends object,
  const Schema extends FormSchema<object, object> | undefined = undefined,
>(
  component: "Form" | typeof Form,
  handlers: ComponentHandlers<"Form"> & Handlers,
  options: { schema?: Schema; submit: FormSubmissionHandler<FormValues<NoInfer<Schema>>> },
  ...extra: CheckKeys<Handlers, ComponentHandlers<"Form">>
): ListenerBindings<Handlers> & { submit: FormSubmissionHandler<FormValues<Schema>> };

/**
 * 라이브러리의 공개 이름, Vue에 타입을 등록한 전역 이름, 또는 가져온 Vue 컴포넌트를 전달합니다.
 * 이벤트 이름과 콜백 인수를 검사하고 v-bind에 넘길 Vue 리스너 객체를 반환합니다.
 */
export function defineComponentHandlers<
  const Source extends ComponentSource,
  Handlers extends object,
>(
  component: Source,
  handlers: ComponentHandlers<Source> & Handlers,
  ...extra: CheckKeys<Handlers, ComponentHandlers<Source>>
): ListenerBindings<Handlers>;
export function defineComponentHandlers(_component: ComponentSource, handlers: object, options?: { submit: Handler }): object {
  const listeners = Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [toHandlerKey(name), handler]));
  return options ? { ...listeners, submit: options.submit } : listeners;
}

type ObservableName<Source> = {
  [Name in keyof Listeners<Source>]-?: undefined extends ReturnType<Extract<Listeners<Source>[Name], Handler>> ? Name : never;
}[keyof Listeners<Source>] & string;
type ListenerArgs<Props, Key extends string> =
  Props extends unknown ? Parameters<Extract<Props[Key & keyof Props], Handler>> : never;
type EventArgs<Source, Name extends string> =
  ListenerArgs<NamedKeysOnly<ComponentProps<ResolveComponent<Source>>>, ListenerKey<Name>>;
type EventValue<Args extends unknown[]> = Args extends [infer Value] ? Value
  : Readonly<Args> | (1 extends Args["length"] ? Args[0] : never);

type EventOptions<Args extends unknown[]> = {
  onEvent?: (...args: Args) => void;
};
type EventBinding<Name extends string, Args extends unknown[], Value> = {
  latest: Readonly<ShallowRef<Value | undefined>>;
  bindings: { [Key in ListenerKey<Name>]: (...args: Args) => undefined };
};

/** v-bind로 이벤트를 연결하고 select가 반환하는 최신 값을 읽기 전용 ref로 받습니다. */
export function useComponentEvent<
  const Source extends ComponentSource, const Name extends string, Selection,
>(
  component: Source,
  name: Name & ObservableName<NoInfer<Source>>,
  options: EventOptions<EventArgs<Source, Name>> & {
    select: (...args: EventArgs<Source, Name>) => Selection;
  },
): EventBinding<Name, EventArgs<Source, Name>, Selection>;
/** 컴포넌트와 이벤트 이름으로 bindings를 만들고 v-bind에 넘깁니다. latest는 최근 이벤트의 단일 인자 또는 인자 튜플을 담습니다. */
export function useComponentEvent<
  const Source extends ComponentSource, const Name extends string,
>(
  component: Source,
  name: Name & ObservableName<NoInfer<Source>>,
  options?: EventOptions<EventArgs<Source, Name>> & { select?: never },
): EventBinding<Name, EventArgs<Source, Name>, EventValue<EventArgs<Source, Name>>>;
export function useComponentEvent(
  _component: ComponentSource,
  name: string,
  options?: { select?: Handler; onEvent?: Handler },
): { latest: Readonly<ShallowRef<unknown>>; bindings: object } {
  const latest = shallowRef<unknown>();
  const bindings = {
    [toHandlerKey(name)](...args: never[]) {
      latest.value = options?.select ? options.select(...args) : args.length === 1 ? args[0] : Object.freeze(args);
      options?.onEvent?.(...args);
      return undefined;
    },
  };
  return { latest: shallowReadonly(latest), bindings };
}
