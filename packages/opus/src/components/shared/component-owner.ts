import { inject, provide, type InjectionKey } from "vue";
import { createComponentOwner, type ComponentOwner } from "../../component-contract";

const ownerKeys = new Map<string, InjectionKey<ComponentOwner>>();

function keyFor(name: string) {
  let key = ownerKeys.get(name);
  if (!key) {
    key = Symbol(name);
    ownerKeys.set(name, key);
  }
  return key;
}

export function provideComponentOwner<const Name extends string>(name: Name, owner = createComponentOwner(name)) {
  if (owner.name !== name) throw new TypeError(`Cannot provide ${owner.name} as ${name}.`);
  provideScopedComponentOwner(name, owner);
  return owner;
}

export function useComponentOwner<const Name extends string>(name: Name, expected?: ComponentOwner<Name>): ComponentOwner<Name> {
  return useScopedComponentOwner(name, name, expected);
}

export function provideScopedComponentOwner(scope: string, owner: ComponentOwner) {
  provide(keyFor(scope), owner);
}

export function useScopedComponentOwner<const Name extends string>(
  scope: string,
  name: Name,
  expected?: ComponentOwner<Name>,
): ComponentOwner<Name> {
  const owner = inject(keyFor(scope), undefined);
  if (owner?.name !== name || (expected && owner.token !== expected.token)) {
    throw new TypeError(`This component part requires its ${name} provider instance.`);
  }
  return owner as ComponentOwner<Name>;
}
