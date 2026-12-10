import { defineComponent, h, type Component } from 'vue'
import UIButton, { type UIButtonProps } from './UIButton.vue'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import type { MessageReader } from '../shared/opus.messages'
import { controlRecipe, controlSizeProp, type WithControlSize } from '../shared/control.style'

/** Wraps a part in an icon button whose accessible name defaults to one built-in message. */
export function iconButtonPart<Part extends Component>(
  Part: Part,
  Icon: Component,
  readLabel: MessageReader,
  appearance: Pick<UIButtonProps, 'variant' | 'layout'> = { variant: 'outline' },
): WithControlSize<Part> {
  return defineComponent({
    inheritAttrs: false,
    props: { size: controlSizeProp },
    setup(props, { attrs, slots }) {
      const label = readLabel()
      return () => {
        if (attrs['as'] || hasCustomControlContent(attrs, slots)) {
          return h(Part, { ...attrs, ...(!usesAsChild(attrs) && props.size && controlRecipe({ size: props.size }).root) }, slots)
        }
        return h(Part, { 'aria-label': label.value, ...attrs, asChild: true }, {
          default: () => h(UIButton, { ...appearance, size: props.size ?? 'sm', icon: Icon }),
        })
      }
    },
  }) as unknown as WithControlSize<Part>
}
