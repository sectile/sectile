import { createComponentOwner, defineComponentContract, defineComponentFeature } from "./component-contract";
import { provideComponentOwner, provideScopedComponentOwner, useComponentOwner, useScopedComponentOwner } from "./components/component-owner";
import { resolvePublicComponentPorts, type PublicComponentPort } from "./public-component-ports";
import type { ComponentRegistration, PublicComponentName } from "./public-registry";

const publicPort = defineComponentFeature((input: PublicComponentPort) => input);
type Capability = NonNullable<ComponentRegistration["features"]>[number];

const scopedFamilies: Partial<Record<string, string>> = {
  AlertDialog: "alert-dialog", Dialog: "dialog", Drawer: "drawer", Sheet: "drawer",
  Popover: "popover", Tooltip: "tooltip",
};

const scopedPartImplementations = new WeakMap<object, object>();

export function scopedPartImplementation(part: object) {
  return scopedPartImplementations.get(part) ?? part;
}

export function bindPublicComponent<const Name extends PublicComponentName, Implementation>(
  name: Name,
  implementation: Implementation,
  registration: ComponentRegistration,
): Implementation {
  const { kind, owner, style, standalone } = registration;
  const entries = resolvePublicComponentPorts(name, registration);
  const features: Partial<Record<Capability, typeof publicPort>> = Object.fromEntries(entries.map(([key]) => [key, publicPort]));
  const binding: Partial<Record<Capability, PublicComponentPort>> = Object.fromEntries(entries);
  const surface = { name, owner, style, features };
  const scope = scopedFamilies[owner];
  if (kind === "part") {
    if (standalone) return defineComponentContract({ ...surface, kind, standalone: true }).bind(binding).component(implementation);
    const part = scope ? beforeSetup(implementation, () => { useScopedComponentOwner(scope, owner); }) : implementation;
    if (scope) scopedPartImplementations.set(part as object, implementation as object);
    return defineComponentContract({ ...surface, kind })
      .bind({ ...binding, owner: createComponentOwner(owner) }).component(part);
  }
  const root = scope ? beforeSetup(implementation, () => { provideScopedComponentOwner(scope, createComponentOwner(owner)); }) : implementation;
  return defineComponentContract({ ...surface, kind }).bind(binding).component(root);
}

function beforeSetup<Part>(implementation: Part, establish: () => void): Part {
  if (!implementation || typeof implementation !== "object") {
    throw new TypeError("A controller-bound factory part must be a Vue component with options.");
  }
  type Setup = (this: unknown, props: unknown, context: unknown) => unknown;
  const options = implementation as { setup?: Setup; __vccOpts?: { setup?: Setup } };
  const base = options.__vccOpts ?? options;
  const { setup } = base;
  // Keep the original component options, setup result, exposed ref, props and slots.
  const checked = {
    ...base,
    setup(this: unknown, props: unknown, context: unknown) {
      establish();
      return setup?.call(this, props, context);
    },
  };
  return (options.__vccOpts ? { ...options, __vccOpts: checked } : checked) as Part;
}

const boundSuites = new WeakMap<object, Map<string, object>>();

export function bindFactoryParts<const Name extends string, const Key extends string, Parts extends Record<Key, unknown>>(
  name: Name,
  registration: { readonly owner: string; readonly parts: readonly Key[] & readonly ["Provider", ...string[]] },
  controller: object,
  parts: Parts & Record<Exclude<keyof Parts, Key>, never>,
): Parts {
  let suites = boundSuites.get(controller);
  if (!suites) {
    suites = new Map();
    boundSuites.set(controller, suites);
  }
  const cached = suites.get(name);
  if (cached) return cached as Parts;
  const factory = defineComponentContract({ ...registration, name, kind: "factory" }).bind({});
  const owner = createComponentOwner(registration.owner);
  const registered = { ...parts };
  for (const key of factory.definition.parts) {
    if (key === "Provider") {
      const provider = defineComponentContract({ name: `${name}.Provider`, kind: "provider", owner: owner.name }).bind({});
      registered[key] = provider.component(beforeSetup(parts[key], () => { provideComponentOwner(owner.name, owner); }));
    } else {
      const part = defineComponentContract({ name: `${name}.${key}`, kind: "part", owner: owner.name }).bind({ owner });
      registered[key] = part.component(beforeSetup(parts[key], () => { useComponentOwner(owner.name, owner); }));
    }
  }
  suites.set(name, registered);
  return registered;
}
