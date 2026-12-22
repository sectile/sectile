import { withClearableModel } from '../clear/clearable.composition'
import { withPolicyProps, type ClearablePolicyComponent } from '../shared/policy-props'
import { CascadeSelectComposition } from './cascade-select.composition'

const cascadePolicyProps = { eligible: true, selectable: true } as const
export const UICascadeSelect: ClearablePolicyComponent<typeof CascadeSelectComposition, typeof cascadePolicyProps> =
  withClearableModel(withPolicyProps(CascadeSelectComposition, cascadePolicyProps, ['requestClose']), null, { expose: ['requestClose'] })
