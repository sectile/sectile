import { createComponentOwner, defineComponentContract } from "./component-contract"
import { provideComponentOwner, provideScopedComponentOwner, useComponentOwner, useScopedComponentOwner } from "./components/shared/component-owner";
import type { ComponentRegistration } from "./public-registry"

const overlayScopes = {
  AlertDialog: "alert-dialog",
  Dialog: "dialog",
  Drawer: "drawer",
  Sheet: "drawer",
  Popover: "popover",
  Tooltip: "tooltip",
} as const

const scopedPartImplementations = new WeakMap<object, object>();

export function scopedPartImplementation(part: object) {
  return scopedPartImplementations.get(part) ?? part;
}

export function scopeOverlayComponent<Implementation>(
  implementation: Implementation,
  { kind, owner }: Pick<ComponentRegistration, "kind"> & { readonly owner: keyof typeof overlayScopes },
): Implementation {
  // Drawer and Sheet use the same underlying context. The nearest one owns its parts.
  const scope = overlayScopes[owner]
  if (kind === "part") {
    const part = beforeSetup(implementation, () => { useScopedComponentOwner(scope, owner) })
    scopedPartImplementations.set(part as object, implementation as object)
    return part
  }
  return beforeSetup(implementation, () => { provideScopedComponentOwner(scope, createComponentOwner(owner)) })
}

function beforeSetup<Part>(implementation: Part, establish: () => void): Part {
  if (!implementation || typeof implementation !== "object") {
    throw new TypeError("A scoped component must be a Vue component with options.")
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
