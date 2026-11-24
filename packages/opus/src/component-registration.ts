import { createComponentOwner, defineComponentContract } from "./component-contract";
import { provideComponentOwner, useComponentOwner } from "./components/component-owner";
import type { ComponentRegistration, PublicComponentName } from "./public-registry";

export function bindPublicComponent<const Name extends PublicComponentName, Implementation>(
  name: Name,
  implementation: Implementation,
  registration: ComponentRegistration,
): Implementation {
  const { kind, owner, style, features: capabilities } = registration;
  const surface = { name, owner, style, capabilities };
  // Preserve the component itself, including its generics and native provider context.
  if (kind === "part") {
    return defineComponentContract({ ...surface, kind })
      .bind({ owner: createComponentOwner(owner) }).component(implementation);
  }
  return defineComponentContract({ ...surface, kind }).bind({}).component(implementation);
}

function beforeSetup<Part>(implementation: Part, establish: () => void): Part {
  if (!implementation || typeof implementation !== "object") {
    throw new TypeError("A controller-bound factory part must be a Vue component with options.");
  }
  type Setup = (this: unknown, ...args: unknown[]) => unknown;
  const options = implementation as { setup?: Setup; __vccOpts?: { setup?: Setup } };
  const base = options.__vccOpts ?? options;
  const { setup } = base;
  // Keep the original component options, setup result, exposed ref, props and slots.
  const checked = {
    ...base,
    setup(this: unknown, ...args: unknown[]) {
      establish();
      return setup?.apply(this, args);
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
  const definition = defineComponentContract({ ...registration, name, kind: "factory" });
  const build = definition.bind({});
  const owner = createComponentOwner(registration.owner);
  const registered = { ...parts };
  for (const key of registration.parts) {
    if (key === "Provider") {
      const provider = defineComponentContract({ name: `${name}.Provider`, kind: "provider", owner: owner.name }).bind({});
      registered[key] = provider.component(beforeSetup(parts[key], () => { provideComponentOwner(owner.name, owner); }));
    } else {
      const part = defineComponentContract({ name: `${name}.${key}`, kind: "part", owner: owner.name }).bind({ owner });
      registered[key] = part.component(beforeSetup(parts[key], () => { useComponentOwner(owner.name, owner); }));
    }
  }
  const suite = build.component(registered);
  suites.set(name, suite);
  return suite;
}
