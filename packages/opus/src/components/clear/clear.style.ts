import { defineRecipe } from '../shared/recipe-variants'

export const clearRecipe = defineRecipe({
  slots: { frame: {}, button: {} },
  variants: {
    placement: {
      input: { frame: { class: 'opus-clearable-control' } },
      trigger: { frame: { class: 'opus-clearable-control opus-clearable-control--trigger' } },
      inset: { frame: { class: 'opus-clearable-control opus-clearable-control--temporal' } },
    },
    button: { icon: { button: { class: 'opus-clear-button' } } },
  },
})
