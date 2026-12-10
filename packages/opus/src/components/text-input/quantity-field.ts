import { withClearableModel, type ClearableComponent } from '../clear/clearable.composition'
import QuantityFieldComposition from './QuantityFieldComposition.vue'

export const UIQuantityField: ClearableComponent<typeof QuantityFieldComposition> = withClearableModel(QuantityFieldComposition, null, {
  message: 'quantity',
})
