import type { TelFieldPolicies as CoreTelFieldPolicies } from '@sectile/core/tel-text'
import { connectTelField, koreaTelPolicies, type TelFieldPolicies } from '@sectile/dom/tel-field'

type Equal<Left, Right> = (<Value>() => Value extends Left ? 1 : 2) extends (<Value>() => Value extends Right ? 1 : 2) ? true : false
type Assert<Condition extends true> = Condition

// The policies type is Core's, re-exported; the Korean preset is that type with both members present.
export type TelPoliciesAreCore = Assert<Equal<TelFieldPolicies, CoreTelFieldPolicies>>
export type KoreaPresetIsCompletePolicies = Assert<Equal<typeof koreaTelPolicies, Required<TelFieldPolicies>>>
declare const element: HTMLInputElement
connectTelField({ element, getText: () => '', setText: () => undefined, policies: koreaTelPolicies, onValueChange: () => undefined })
