import { defineComponent, h, shallowRef, type Component } from "vue";
import type { ClearableComponent } from "../clear/clearable.composition";

type PolicyMap = Readonly<Record<string, true | string | readonly [path: string, format: true | readonly string[]]>>;
type Path<Key extends string, Spec> = Spec extends true ? Key : Spec extends readonly [infer Name, unknown] ? Name : Spec;
type PolicyValue<Policy, P> = P extends `${infer First}.${infer Rest}`
  ? First extends keyof NonNullable<Policy> ? PolicyValue<NonNullable<Policy>[First], Rest> : never
  : P extends keyof NonNullable<Policy> ? NonNullable<Policy>[P] : never;

export type DirectPolicyProps<Policy, Map extends PolicyMap> = {
  [Key in keyof Map & string]?: Map[Key] extends readonly [string, readonly (infer Choice)[]]
    ? Choice : PolicyValue<Policy, Path<Key, Map[Key]>>;
};

// Use this alias explicitly on public exports to retain the original Vue
// declaration in the generated types and resolve it in the consumer's project.
export type WithPolicyProps<Root, Map extends PolicyMap> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props extends { policies?: unknown } }
    ? new () => Omit<Instance, "$props"> & { $props: Omit<Props, "policies"> & DirectPolicyProps<Props["policies"], Map> }
    : Root
  : Root;

export type ClearablePolicyComponent<Root, Map extends PolicyMap> = ClearableComponent<WithPolicyProps<Root, Map>>;

export function policyBindings(attrs: Record<string, unknown>, map: PolicyMap) {
  const entries = Object.entries(map).map(([key, spec]) => ({
    key,
    kebab: key.replace(/[A-Z]/g, char => `-${char.toLowerCase()}`),
    path: (spec === true ? key : typeof spec === "string" ? spec : spec[0]).split("."),
    boolean: Array.isArray(spec) && spec[1] === true,
  }));
  let previous: unknown[] | undefined;
  let policies: Record<string, unknown> | undefined;

  return (): Record<string, unknown> & { policies?: Record<string, unknown> } => {
    const { policies: _policies, ...bindings } = attrs;
    const values = entries.map(({ key, kebab, boolean }) => {
      const value = bindings[key] ?? bindings[kebab];
      delete bindings[key];
      delete bindings[kebab];
      return boolean && (value === "" || value === kebab) ? true : value;
    });
    if (!previous || values.some((value, index) => !Object.is(value, previous?.[index]))) {
      previous = values;
      policies = undefined;
      for (const [index, { path }] of entries.entries()) {
        const value = values[index];
        if (value === undefined) continue;
        let target = policies ??= {};
        for (const segment of path.slice(0, -1)) {
          target = (target[segment] ??= {}) as Record<string, unknown>;
        }
        target[path[path.length - 1]!] = value;
      }
    }
    return { ...bindings, policies };
  };
}

export const sequenceBoundary = ["boundary", ["stop", "wrap"]] as const;
export const gridBoundary = ["boundary", ["stop", "wrap-axis"]] as const;

export function withPolicyProps<Root extends Component, const Map extends PolicyMap>(
  root: Root, map: Map, exposeKeys: readonly string[] = [],
): WithPolicyProps<Root, Map> {
  const metadata = root as Root & { __sectileFormLabelMode?: "for" | "labelledby" };
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: metadata.__sectileFormLabelMode,
    setup(_, { attrs, slots, expose }) {
      const bindings = policyBindings(attrs, map);
      const instance = exposeKeys.length ? shallowRef<Record<string, unknown>>() : undefined;
      if (instance) {
        const exposed = {};
        for (const key of exposeKeys) {
          Object.defineProperty(exposed, key, { enumerable: true, get: () => instance.value?.[key] });
        }
        expose(exposed);
      }
      return () => h(root, instance ? { ...bindings(), ref: instance } : bindings(), slots);
    },
  }) as unknown as WithPolicyProps<Root, Map>;
}
