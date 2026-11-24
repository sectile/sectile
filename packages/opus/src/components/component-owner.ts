import { inject, provide, type InjectionKey } from "vue";
import { createComponentOwner, type ComponentOwner } from "../component-contract";

const ownerKey: InjectionKey<ComponentOwner> = Symbol("ComponentOwner");

export function provideComponentOwner<const Name extends string>(name: Name) {
  const owner = createComponentOwner(name);
  provide(ownerKey, owner);
  return owner;
}

export function useComponentOwner<const Name extends string>(name: Name, expected?: ComponentOwner<Name>): ComponentOwner<Name> {
  const owner = inject(ownerKey, undefined);
  if (owner?.name !== name || (expected && owner.token !== expected.token)) {
    throw new TypeError(`This component part requires its ${name} provider instance.`);
  }
  return owner as ComponentOwner<Name>;
}
