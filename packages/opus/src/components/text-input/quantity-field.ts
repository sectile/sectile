import { withClearableModel, type ClearableComponent } from "../clear/clearable.composition";
import QuantityFieldComposition from "./QuantityFieldComposition.vue";

export const UIQuantityField: ClearableComponent<typeof QuantityFieldComposition> = withClearableModel(QuantityFieldComposition, null, {
  label: "수량 지우기",
});
