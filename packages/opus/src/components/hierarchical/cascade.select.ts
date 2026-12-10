import { withClearableModel } from "../clear/with.clearable";
import { withPolicyProps, type ClearablePolicyComponent } from "../shared/policy.props";
import { CascadeSelectComposition } from "./cascade.composition";

const cascadePolicyProps = { eligible: true, selectable: true } as const;
export const UICascadeSelect: ClearablePolicyComponent<typeof CascadeSelectComposition, typeof cascadePolicyProps> =
  withClearableModel(withPolicyProps(CascadeSelectComposition, cascadePolicyProps), null);
