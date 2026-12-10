import type { GlobalComponents, VNodeChild } from 'vue'
import type { PublicComponentName } from './public-registry'

/**
 * The public library, registered by the root entry as `library`, so the shared helpers below
 * resolve public names without depending on the library that uses them. A property keeps each
 * component type lazy: resolving one name does not resolve the others.
 */
export interface PublicLibrary {}

/** Public component types by public name, once the root entry registers the library. */
export type PublicComponentTypes = PublicLibrary extends { readonly library: infer Library } ? Library : Record<never, never>

// Collect names without instantiating unrelated global component types.
/** Vue의 `GlobalComponents`에 이름으로 등록한 컴포넌트의 이름입니다. */
type RegisteredComponentName = keyof {
  [Name in keyof GlobalComponents as string extends Name ? never : Name & string]: unknown;
}

/** props 타입을 읽을 수 있는 Vue 컴포넌트 생성자 또는 함수입니다. */
export type ComponentDefinition = (abstract new (...args: never[]) => { $props: unknown })
  | ((props: never, ...args: never[]) => VNodeChild)

/** 라이브러리의 공개 이름, Vue 전역 등록 이름, 가져온 컴포넌트를 받을 수 있습니다. */
export type ComponentSource = PublicComponentName | RegisteredComponentName | ComponentDefinition

/** 이름을 해당 Vue 컴포넌트 타입으로 해석합니다. 컴포넌트를 직접 넘기면 그 타입을 사용합니다. */
export type ResolveComponent<Source> = Source extends PublicComponentName & keyof PublicComponentTypes ? PublicComponentTypes[Source]
  : Source extends keyof GlobalComponents ? GlobalComponents[Source] : Source

// Vue's generated slot types can add a second constructor with narrower props.
export type ComponentInstance<Component> = Component extends {
  new (...args: never[]): infer First
  new (...args: never[]): infer Second
} ? First | Second : Component extends abstract new (...args: never[]) => infer Instance ? Instance : never

type InstanceProps<Instance> = Instance extends { $props: infer Props } ? Props : never
type FunctionProps<Component> = Component extends (props: infer Props, ...args: never[]) => unknown ? Props : never

/** 컴포넌트가 노출한 props와 이벤트 리스너의 타입을 가져옵니다. */
export type ComponentProps<Component> = InstanceProps<ComponentInstance<Component>> | FunctionProps<Component>

/** 선언에 개별 이름이 지정된 키를 골라냅니다. */
export type NamedKeysOnly<Value> = {
  [Key in keyof Value as string extends Key ? never : number extends Key ? never : symbol extends Key ? never : Key]: Value[Key]
}

/** Opus가 소유한 상태가 바뀔 때 `<상태>Change` 이벤트로 전달하는 이전 값, 현재 값과 사유입니다. */
export interface StateChange<State, Reason extends string = string> {
  readonly previous: State
  readonly current: State
  readonly reason: Reason
}
