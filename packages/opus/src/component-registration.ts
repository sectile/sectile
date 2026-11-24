import { createComponentOwner, defineComponentContract } from "./component-contract";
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

export function bindFactoryParts<const Name extends string, const Key extends string, Parts extends Record<Key, unknown>>(
  name: Name,
  registration: { readonly owner: string; readonly parts: readonly Key[] },
  parts: Parts & Record<Exclude<keyof Parts, Key>, never>,
): Parts {
  const definition = defineComponentContract({ ...registration, name, kind: "factory" });
  const build = definition.bind({});
  const owner = createComponentOwner(registration.owner);
  for (const key of registration.parts) {
    const part = defineComponentContract({ name: `${name}.${key}`, kind: "part", owner: owner.name }).bind({ owner });
    part.component(parts[key]);
  }
  return build.component(parts);
}
