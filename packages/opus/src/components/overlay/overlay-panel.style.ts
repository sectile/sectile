import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { roleAttributes } from '../../styles/style-roles'

export const overlayPanelRecipe = defineRecipe({
  slots: { root: {} },
  variants: {
    panel: {
      drawer: { root: { ...roleAttributes('overlay-surface', 'root'), class: 'opus-drawer-panel' } },
      sheet: { root: { ...roleAttributes('overlay-surface', 'root'), class: 'opus-sheet-panel' } },
    },
    surface: {
      dialog: { root: { ...roleAttributes('overlay-surface', 'root'), class: 'opus-dialog-panel opus-inset-frame' } },
      alert: { root: { ...roleAttributes('overlay-surface', 'root'), class: 'opus-dialog-panel' } },
    },
    close: { visible: { root: { class: 'opus-dialog-panel--with-close' } } },
    size: attributeVariants('root', ['data-size'], ['sm', 'md', 'lg']),
    block: { full: { root: { 'data-block': 'true' } } },
  },
})
