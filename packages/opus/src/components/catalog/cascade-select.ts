import { withClearableModel, type ClearableComponent } from "../clear/with-clearable";
import { CascadeSelectComposition } from "./cascade-composition";

export const UICascadeSelect: ClearableComponent<typeof CascadeSelectComposition> = withClearableModel(CascadeSelectComposition, null);
