import { withClearableModel, type ClearableComponent } from "../clear/with.clearable";
import QuantityFieldComposition from "./QuantityFieldComposition.vue";

export const UIQuantityField: ClearableComponent<typeof QuantityFieldComposition> = withClearableModel(QuantityFieldComposition, null, {
  label: "수량 지우기",
});
