import type { GlobalComponents, VNodeChild } from "vue";
import type * as library from "./library-exports";
import type { PublicComponentName } from "./public-registry";

// Collect names without instantiating unrelated global component types.
type RegisteredComponentName = keyof {
  [Name in keyof GlobalComponents as string extends Name ? never : Name & string]: unknown;
};

export type ComponentDefinition = (abstract new (...args: never[]) => { $props: unknown })
  | ((props: never, ...args: never[]) => VNodeChild);
export type ComponentSource = PublicComponentName | RegisteredComponentName | ComponentDefinition;

export type ResolveComponent<Source> = Source extends PublicComponentName ? (typeof library)[Source]
  : Source extends keyof GlobalComponents ? GlobalComponents[Source] : Source;

// Vue's generated slot types can add a second constructor with narrower props.
export type ComponentInstance<Component> = Component extends {
  new (...args: never[]): infer First;
  new (...args: never[]): infer Second;
} ? First | Second : Component extends abstract new (...args: never[]) => infer Instance ? Instance : never;

type InstanceProps<Instance> = Instance extends { $props: infer Props } ? Props : never;
type FunctionProps<Component> = Component extends (props: infer Props, ...args: never[]) => unknown ? Props : never;

export type ComponentProps<Component> = InstanceProps<ComponentInstance<Component>> | FunctionProps<Component>;

export type NamedKeysOnly<Value> = {
  [Key in keyof Value as string extends Key ? never : number extends Key ? never : symbol extends Key ? never : Key]: Value[Key]
};
