import { defineStyleRecipe } from '../../styles/style-recipe'
import type { ControlSize } from '../shared/control.style'

const temporalFieldRecipe = defineStyleRecipe({
  slots: {
    frame: { role: 'field', slot: 'root' },
    editor: { role: 'field', slot: 'editor' },
    trigger: { role: 'button', slot: 'root' },
    icon: { role: 'button', slot: 'icon' },
  },
  variants: {
    layout: {
      framed: { frame: { layout: 'temporal' } },
    },
    size: {
      xs: { frame: { size: 'xs' } },
      sm: { frame: { size: 'sm' } },
      md: { frame: { size: 'md' } },
      lg: { frame: { size: 'lg' } },
      xl: { frame: { size: 'xl' } },
    },
    trigger: { inset: { trigger: { shape: 'square', appearance: 'ghost', buttonLayout: 'field-action' } } },
  },
  defaults: { layout: 'framed', size: 'md', trigger: 'inset' },
})

export const temporalEditorStyle = temporalFieldRecipe().editor
export const temporalTriggerStyle = temporalFieldRecipe().trigger
export const temporalTriggerIconStyle = temporalFieldRecipe().icon

export function temporalFrameStyle(size?: ControlSize) {
  return temporalFieldRecipe({ size: size ?? 'md' }).frame
}
