import { defineStyleRecipe } from "../../styles/style.recipes";
import type { ControlSize } from "../shared/control.recipes";

const temporalFieldRecipe = defineStyleRecipe({
  slots: {
    frame: { role: "field", slot: "root" },
    editor: { role: "field", slot: "editor" },
    trigger: { role: "button", slot: "root" },
    icon: { role: "button", slot: "icon" },
  },
  variants: {
    layout: {
      framed: { frame: { layout: "temporal" } },
      native: { frame: { layout: "input" } },
    },
    size: {
      sm: { frame: { size: "sm" } },
      md: { frame: { size: "md" } },
      lg: { frame: { size: "lg" } },
    },
    trigger: { inset: { trigger: { shape: "square", appearance: "ghost", buttonLayout: "field-action" } } },
  },
  defaults: { layout: "framed", size: "md", trigger: "inset" },
});

export const temporalEditorStyle = temporalFieldRecipe().editor;
export const temporalTriggerStyle = temporalFieldRecipe().trigger;
export const temporalTriggerIconStyle = temporalFieldRecipe().icon;

export function temporalFrameStyle(size?: ControlSize) {
  return temporalFieldRecipe({ size: size ?? "md" }).frame;
}

export function nativeTemporalStyle(size?: ControlSize) {
  return temporalFieldRecipe({ layout: "native", size: size ?? "md" }).frame;
}
