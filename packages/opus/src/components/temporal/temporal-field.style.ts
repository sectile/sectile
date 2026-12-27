import { defineStyleRecipe } from '../../styles/style-recipe'
import type { ControlSize, FieldVariant } from '../shared/control.style'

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
    look: {
      outline: { frame: { appearance: 'outline' } },
      soft: { frame: { appearance: 'soft' } },
    },
    trigger: { inset: { trigger: { shape: 'square', appearance: 'ghost', buttonLayout: 'field-action' } } },
  },
  defaults: { layout: 'framed', size: 'md', trigger: 'inset' },
})

export const temporalEditorStyle = temporalFieldRecipe().editor
export const temporalTriggerStyle = temporalFieldRecipe().trigger
export const temporalTriggerIconStyle = temporalFieldRecipe().icon

export function temporalFrameStyle({ size = 'md', variant = 'outline' }: { size?: ControlSize | undefined; variant?: FieldVariant | undefined }) {
  return temporalFieldRecipe({ size, look: variant }).frame
}
