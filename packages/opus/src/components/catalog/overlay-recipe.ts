import { attributeVariants, defineRecipe } from "../define-recipe";

export const overlayPanelRecipe = defineRecipe({
  slots: { root: {} },
  variants: {
    panel: {
      drawer: { root: { class: "ui-drawer-panel" } },
      sheet: { root: { class: "ui-sheet-panel" } },
    },
    surface: {
      dialog: { root: { class: "ui-dialog-panel ui-inset-frame" } },
      alert: { root: { class: "ui-dialog-panel" } },
    },
    close: { visible: { root: { class: "ui-dialog-panel--with-close" } } },
    size: attributeVariants("root", ["data-size"], ["sm", "md", "lg"]),
    block: { full: { root: { "data-block": "true" } } },
  },
});
