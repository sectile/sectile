import { koreaTelPolicies } from '@sectile/core/tel-format'
import type { TelFieldPolicies } from '@sectile/core/tel-text'

type Equal<Left, Right> = (<Value>() => Value extends Left ? 1 : 2) extends (<Value>() => Value extends Right ? 1 : 2) ? true : false
type Assert<Condition extends true> = Condition

// The Korean preset is the telephone policies type with both members present; there is no second interface.
export type KoreaPresetIsCompletePolicies = Assert<Equal<typeof koreaTelPolicies, Required<TelFieldPolicies>>>
const policies: TelFieldPolicies = koreaTelPolicies
const parsed: string | null = koreaTelPolicies.parse('010-1234-5678')
const shown: string = koreaTelPolicies.format('+821012345678')
void [policies, parsed, shown]
// @ts-expect-error a policy that takes two arguments is not a public policy.
const widePolicy: TelFieldPolicies = { format: (value: string, extra: string) => value + extra }
void widePolicy
