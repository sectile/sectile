import { defineComponent, h, type Component } from 'vue'
import UIButton, { type UIButtonProps } from './UIButton.vue'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import type { MessageReader } from '../shared/opus.messages'
import { controlRecipe, controlSizeProp, type ControlSize, type WithControlSize } from '../shared/control.style'

interface IconButtonPartOptions extends Pick<UIButtonProps, 'variant' | 'layout'> {
  /** Reads the size of the root around the part in its setup, for a part that was given none. */
  readonly useSize?: () => () => ControlSize | undefined
}

/** Wraps a part in an icon button whose accessible name defaults to one built-in message. */
export function iconButtonPart<Part extends Component>(
  Part: Part,
  Icon: Component,
  readLabel: MessageReader,
  { useSize, ...appearance }: IconButtonPartOptions = { variant: 'outline' },
): WithControlSize<Part> {
  return defineComponent({
    inheritAttrs: false,
    props: { size: controlSizeProp },
    setup(props, { attrs, slots }) {
      const label = readLabel()
      const rootSize = useSize?.()
      return () => {
        const size = props.size ?? rootSize?.()
        if (attrs['as'] || hasCustomControlContent(attrs, slots)) {
          return h(Part, { ...attrs, ...(!usesAsChild(attrs) && controlRecipe({ size }).root) }, slots)
        }
        return h(Part, { 'aria-label': label.value, ...attrs, asChild: true }, {
          default: () => h(UIButton, { ...appearance, size, icon: Icon }),
        })
      }
    },
  }) as unknown as WithControlSize<Part>
}
