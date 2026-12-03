import type { FormSchema, FormSchemaInput, FormSchemaOutput } from "@sectile/vue/form";
import type { FileUploadAdapter, FileUploadItem } from "@sectile/vue/form/file-upload";
import { shallowReadonly, shallowRef, toHandlerKey, type GlobalComponents, type ShallowRef, type VNodeChild, type VNodeProps } from "vue";
import type { AsyncWork } from "./components/headless/actions";
import type { ComponentProps, NamedKeysOnly } from "./component-types";
import type * as library from "./library-exports";
import type { PublicComponentName } from "./public-registry";

// Collect names without instantiating unrelated global component types.
type RegisteredComponentName = keyof {
  [Name in keyof GlobalComponents as string extends Name ? never : Name & string]: unknown;
};
type ComponentSource = PublicComponentName | RegisteredComponentName
  | (abstract new (...args: never[]) => { $props: unknown })
  | ((props: never, ...args: never[]) => VNodeChild);
// Inspecting a generic component's props uses its constraint, so preserve Form's declared default.
type WithDefaults<Component> = Component extends typeof library.Form ? typeof library.Form<Record<string, unknown>> : Component;
type ResolveComponent<Source> = WithDefaults<
  Source extends PublicComponentName ? (typeof library)[Source]
    : Source extends keyof GlobalComponents ? GlobalComponents[Source]
    : Source
>;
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
type ComponentListeners<Component> = ListenerProps<NamedKeysOnly<ComponentProps<Component>>>;
type Listeners<Source> = ComponentListeners<ResolveComponent<Source>>;

/** Event handlers keyed by the event names declared by a local or registered component. */
export type ComponentHandlers<Source extends ComponentSource> =
  keyof Listeners<Source> extends never ? EmptyHandlers : Listeners<Source>;

type ListenerBindings<Handlers, Preserved extends string = never> = {
  [Name in keyof Handlers as Name extends string
    ? Name extends Preserved ? Name : ListenerKey<Name>
    : never]: Handlers[Name];
};
type FormBindings<Schema extends FormSchema<object, object>> =
  { schema: Schema } & ComponentHandlers<typeof library.Form<FormSchemaInput<Schema>, FormSchemaOutput<Schema>>>;

type ExtraKeys<Actual, Expected> = Actual extends unknown ? Exclude<keyof Actual, keyof Expected> : never;
// Apply exactness after contextual typing has inferred the callbacks.
type CheckKeys<Actual, Expected> = ExtraKeys<Actual, Expected> extends never ? [] : [never];

/** "Form"의 핸들러 객체에 schema를 포함하면 submit:form 컨텍스트의 value를 스키마의 출력 타입으로 추론합니다. */
export function defineComponentHandlers<
  const Schema extends FormSchema<object, object>,
  Bindings extends object,
>(
  component: "Form",
  bindings: { schema: Schema } & FormBindings<NoInfer<Schema>> & Bindings,
  ...extra: CheckKeys<Bindings, FormBindings<NoInfer<Schema>>>
): ListenerBindings<Bindings, "schema">;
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
export function defineComponentHandlers(component: ComponentSource, handlers: object): object {
  return Object.fromEntries(Object.entries(handlers).map(([name, value]) => [
    component === "Form" && name === "schema" ? name : toHandlerKey(name), value,
  ]));
}

type UploadReceipt<Props> = Props extends { adapter: FileUploadAdapter<File, infer Receipt> } ? Receipt : unknown;
type UploadID<Props> = Props extends { items: readonly FileUploadItem<infer ID extends string, File>[] } ? ID : string;
type ObservedComponent<Source, Props> = Source extends "AsyncAction"
  ? Props extends { work: AsyncWork<infer Input, infer Result> } ? typeof library.AsyncAction<Input, Result> : ResolveComponent<Source>
  : Source extends "FileUpload" ? typeof library.FileUpload<UploadReceipt<Props>>
  : Source extends "FileUploadQueue" ? typeof library.FileUploadQueue<UploadID<Props>, UploadReceipt<Props>>
  : ResolveComponent<Source>;
type ObservableName<Source> = {
  [Name in keyof Listeners<Source>]-?: undefined extends ReturnType<Extract<Listeners<Source>[Name], Handler>> ? Name : never;
}[keyof Listeners<Source>] & string;
type ListenerArgs<Props, Key extends string> =
  Props extends unknown ? Parameters<Extract<Props[Key & keyof Props], Handler>> : never;
type EventArgs<Source, Props, Name extends string> =
  ListenerArgs<NamedKeysOnly<ComponentProps<ObservedComponent<Source, Props>>>, ListenerKey<Name>>;
type EventValue<Args extends unknown[]> = Args extends [infer Value] ? Value
  : Readonly<Args> | (1 extends Args["length"] ? Args[0] : never);

type EventOptions<Source, Props, Name extends string, Args extends unknown[]> = {
  props?: Props & Partial<ComponentProps<ObservedComponent<Source, NoInfer<Props>>>> & { [Key in ListenerKey<Name>]?: never };
  onEvent?: (...args: Args) => void;
};
type EventBinding<Name extends string, Props, Args extends unknown[], Value> = {
  latest: Readonly<ShallowRef<Value | undefined>>;
  bindings: Props & { [Key in ListenerKey<Name>]: (...args: Args) => undefined };
};

/** v-bind로 이벤트를 연결하고 select가 반환하는 최신 값을 읽기 전용 ref로 받습니다. */
export function useComponentEvent<
  const Source extends ComponentSource, const Name extends ObservableName<NoInfer<Source>>, const Props extends object, Selection,
>(
  component: Source,
  name: Name,
  options: EventOptions<Source, Props, Name, EventArgs<Source, NoInfer<Props>, Name>> & {
    select: (...args: EventArgs<Source, NoInfer<Props>, Name>) => Selection;
  },
): EventBinding<Name, Props, EventArgs<Source, Props, Name>, Selection>;
/** 컴포넌트와 이벤트 이름으로 bindings를 만들고 v-bind에 넘깁니다. latest는 최근 이벤트의 단일 인자 또는 인자 튜플을 담습니다. */
export function useComponentEvent<
  const Source extends ComponentSource, const Name extends ObservableName<NoInfer<Source>>, const Props extends object = Record<never, never>,
>(
  component: Source,
  name: Name,
  options?: EventOptions<Source, Props, Name, EventArgs<Source, NoInfer<Props>, Name>> & { select?: never },
): EventBinding<Name, Props, EventArgs<Source, Props, Name>, EventValue<EventArgs<Source, Props, Name>>>;
export function useComponentEvent(
  _component: ComponentSource,
  name: string,
  options?: { props?: object; select?: Handler; onEvent?: Handler },
): { latest: Readonly<ShallowRef<unknown>>; bindings: object } {
  const latest = shallowRef<unknown>();
  const bindings = {
    ...options?.props,
    [toHandlerKey(name)](...args: never[]) {
      latest.value = options?.select ? options.select(...args) : args.length === 1 ? args[0] : Object.freeze(args);
      options?.onEvent?.(...args);
      return undefined;
    },
  };
  return { latest: shallowReadonly(latest), bindings };
}
