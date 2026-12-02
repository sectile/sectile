import type { FormSchema, FormSchemaInput, FormSchemaOutput } from "@sectile/vue/form";
import type { GlobalComponents, VNodeChild, VNodeProps } from "vue";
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
    [Listener<Props, Key>] extends [never] ? never : Key]?: Listener<Props, Key>;
};
type EmptyHandlers = Record<PropertyKey, never>;
type Listeners<Source> = ListenerProps<NamedKeysOnly<ComponentProps<ResolveComponent<Source>>>>;

/** Vue listener props inferred from a local component or a registered component name. */
export type ComponentHandlers<Source extends ComponentSource> =
  keyof Listeners<Source> extends never ? EmptyHandlers : Listeners<Source>;

type FormBindings<Schema extends FormSchema<object, object>> =
  { schema: Schema } & ComponentHandlers<typeof library.Form<FormSchemaInput<Schema>, FormSchemaOutput<Schema>>>;

type ExtraKeys<Actual, Expected> = Actual extends unknown ? Exclude<keyof Actual, keyof Expected> : never;
// Apply exactness after contextual typing has inferred the callbacks.
type CheckKeys<Actual, Expected> = ExtraKeys<Actual, Expected> extends never ? [] : [never];

/** 첫 인수로 "Form"을 넘기고 핸들러 객체에 schema를 포함하면 onSubmit의 values 타입을 스키마의 출력 타입에서 추론합니다. */
export function defineComponentHandlers<
  const Schema extends FormSchema<object, object>,
  Bindings extends object,
>(
  component: "Form",
  bindings: { schema: Schema } & FormBindings<NoInfer<Schema>> & Bindings,
  ...extra: CheckKeys<Bindings, FormBindings<NoInfer<Schema>>>
): Bindings;
/**
 * 라이브러리의 공개 이름, Vue에 타입을 등록한 전역 이름, 또는 가져온 Vue 컴포넌트를 전달합니다.
 * 핸들러의 키와 인수 타입을 검사하고 두 번째 인수로 전달한 객체를 반환합니다.
 */
export function defineComponentHandlers<
  const Source extends ComponentSource,
  Handlers extends object,
>(
  component: Source,
  handlers: ComponentHandlers<Source> & Handlers,
  ...extra: CheckKeys<Handlers, ComponentHandlers<Source>>
): Handlers;
export function defineComponentHandlers(_component: ComponentSource, handlers: object): object {
  return handlers;
}
