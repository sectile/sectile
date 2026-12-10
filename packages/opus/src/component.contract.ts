import type { ActionBinding } from "./components/headless/action.binding";
import type { DataController } from "./components/headless/data.source-controller";
import type { StyleBinding } from "./styles/style.recipes";

export type ComponentKind = "component" | "part" | "provider" | "renderless" | "factory";

export interface ComponentFeature<Input, Binding = Input> {
  bind(input: Input): Binding;
}

export function defineComponentFeature<Input, Binding>(bind: (input: Input) => Binding): ComponentFeature<Input, Binding> {
  return { bind };
}

export interface ComponentOwner<Name extends string = string> {
  readonly name: Name;
  readonly token: symbol;
}

export function createComponentOwner<const Name extends string>(name: Name): ComponentOwner<Name> {
  return Object.freeze({ name, token: Symbol(name) });
}

type FeatureMap = Readonly<Record<string, ComponentFeature<never, unknown>>>;
type Definition = {
  readonly name: string;
  readonly kind: ComponentKind;
  readonly slots?: readonly string[];
  readonly features?: FeatureMap;
} & (
  | { readonly kind: "part"; readonly owner: string; readonly standalone?: boolean; readonly parts?: never }
  | { readonly kind: "factory"; readonly parts: readonly string[]; readonly owner?: string }
  | { readonly kind: "component" | "provider" | "renderless"; readonly owner?: string; readonly parts?: never }
);

type Features<Spec extends Definition> = Spec extends { features: infer F extends FeatureMap } ? F : {};
type Slots<Spec extends Definition> = Spec extends { slots: readonly (infer Slot extends string)[] } ? Slot : never;
type BindingParameters<Spec extends Definition> = {
  [Key in keyof Features<Spec>]: Key extends "style"
    ? { recipe: (...options: never[]) => Readonly<Record<Slots<Spec>, StyleBinding>> }
    : NonNullable<Features<Spec>[Key]> extends ComponentFeature<infer Input, unknown> ? Input : never;
} & (Spec extends { kind: "part"; owner: infer Name extends string; standalone?: false }
  ? { owner: ComponentOwner<Name> } : {});
type BindingResults<Spec extends Definition, Input extends BindingParameters<Spec>> = {
  readonly [Key in keyof Features<Spec>]: Key extends "style" ? Input[Key & keyof Input]
    : NonNullable<Features<Spec>[Key]> extends ComponentFeature<never, infer Bound> ? Bound : never;
};
type Exact<Input, Expected> = Input & Record<Exclude<keyof Input, keyof Expected>, never>;
type ExactStyleSlots<Spec extends Definition, Input> = Input extends { style: { recipe: (...options: never[]) => infer Bindings } }
  ? Exclude<keyof Bindings, Slots<Spec>> extends never ? unknown : { style: never }
  : unknown;
type FactoryParts<Implementation> = Implementation extends (...args: never[]) => infer Parts ? Parts : Implementation;
type FactoryShape<Spec extends Definition, Implementation> = Spec extends { kind: "factory"; parts: readonly (infer Part extends string)[] }
  ? FactoryParts<Implementation> extends Record<Part, unknown>
    ? Exclude<keyof FactoryParts<Implementation>, Part> extends never ? unknown : never
    : never
  : unknown;

export function defineComponentContract<const Spec extends Definition>(specification: Spec) {
  const { kind, name } = specification;
  const features = specification.features ?? {};
  if (!name.trim()) throw new TypeError("A component contract requires a name.");
  if (specification.slots && new Set(specification.slots).size !== specification.slots.length) {
    throw new TypeError(`Component contract has duplicate slots: ${name}`);
  }
  if (specification.kind === "factory" && new Set(specification.parts).size !== specification.parts.length) {
    throw new TypeError(`Component factory has duplicate parts: ${name}`);
  }

  return {
    definition: specification,
    bind<const Input extends BindingParameters<Spec>>(inputs: Exact<Input, BindingParameters<Spec>> & ExactStyleSlots<Spec, Input>) {
      const values = inputs as Record<string, unknown>;
      const bound: Record<string, unknown> = {};
      if (kind === "part" && !specification.standalone) {
        const owner = values.owner as ComponentOwner | undefined;
        if (owner?.name !== specification.owner) throw new TypeError(`${name} requires an owner of type ${specification.owner}.`);
      }
      for (const [key, feature] of Object.entries(features)) {
        if (!Object.hasOwn(values, key)) throw new TypeError(`Missing ${key} for component contract ${name}.`);
        bound[key] = feature.bind(values[key] as never);
      }
      return {
        definition: specification,
        bindings: bound as BindingResults<Spec, Input>,
        component<Implementation>(implementation: Implementation & FactoryShape<Spec, Implementation>): Implementation { return implementation; },
      };
    },
  };
}

export const actionFeature = defineComponentFeature((binding: ActionBinding) => binding);
export const styleFeature = defineComponentFeature((binding: { recipe: (...options: never[]) => Readonly<Record<string, StyleBinding>> }) => binding);

export function dataFeature<Query, Result>() {
  return defineComponentFeature((controller: DataController<Query, Result>) => controller);
}
