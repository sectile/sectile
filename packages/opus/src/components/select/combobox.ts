import { withClearableModel } from '../clear/clearable.composition'
import { sequenceBoundary, withPolicyProps, type ClearablePolicyComponent } from '../shared/policy-props'
import { ComboboxComposition } from './combobox.composition'

const comboboxPolicyProps = { eligible: true, boundary: sequenceBoundary } as const
export const UICombobox: ClearablePolicyComponent<typeof ComboboxComposition, typeof comboboxPolicyProps> =
  withClearableModel(withPolicyProps(ComboboxComposition, comboboxPolicyProps, ['requestClose']), null, { clearInput: true, expose: ['requestClose'] })
