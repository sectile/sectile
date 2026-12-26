import { sequenceBoundary, withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { ComboboxComposition } from './combobox.composition'

const comboboxPolicyProps = { eligible: true, boundary: sequenceBoundary } as const
export const UICombobox: WithPolicyProps<typeof ComboboxComposition, typeof comboboxPolicyProps> =
  withPolicyProps(ComboboxComposition, comboboxPolicyProps, ['requestClose', 'clear'])
