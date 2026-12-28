import type { Component, PropType, Slots } from 'vue'

/**
 * What stands at the two ends of a control. Every field with a frame takes these names, as a button does. An icon is
 * only drawn; a button and anything else goes in the slot of the same end, which replaces the icon.
 */
export interface ControlEdgeProps {
  /** The icon in front of the text. */
  icon?: Component | undefined
  /** The icon after the text, in front of a button of the control itself such as the one that opens its list. */
  trailingIcon?: Component | undefined
}

export interface ControlEdgeSlots {
  /** What stands in front of the text, in place of `icon`. */
  leading?(): unknown
  /** What stands after the text, in place of `trailingIcon`. */
  trailing?(): unknown
}

/** The option of `icon` and `trailingIcon`. A bundler keeps a component whose props spread an object of options. */
export const controlEdgeIconProp = [Object, Function] as PropType<Component | undefined>

/** The slots of the two ends that an application fills, for the part that draws them. */
export function controlEdgeSlots({ leading, trailing }: ControlEdgeSlots | Slots): { leading?: () => unknown; trailing?: () => unknown } {
  return { ...(leading && { leading: () => leading() }), ...(trailing && { trailing: () => trailing() }) }
}
