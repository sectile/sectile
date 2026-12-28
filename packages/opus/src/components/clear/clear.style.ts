import { defineRecipe } from '../shared/recipe-variants'

export const clearRecipe = defineRecipe({
  slots: { button: {} },
  variants: { button: { icon: { button: { class: 'opus-clear-button' } } } },
})
