import { CloseIcon, SuccessIcon } from '../shared/icons'
import { ToastClose, ToastDescription, ToastProvider, ToastRoot, ToastTitle, type ToastRootSlotProps } from '@sectile/vue/toast'
import { defineComponent, h, type Component, type PropType } from 'vue'
import UIButton from '../button/UIButton.vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { hasCustomControlContent } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import { withAnimatedOverlayPart } from './overlay-part.motion'
import { toastMessages } from './toast.messages'

// Names the close buttons in the language of the messages, unless the application names them.
export const UIToastProvider = /* @__PURE__ */ defineComponent({
  name: 'UIToastProvider',
  inheritAttrs: false,
  props: { closeLabel: String },
  setup(props, { attrs, slots }) {
    const messages = useMessages('toast', toastMessages)
    return () => h(ToastProvider as Component, { ...attrs, closeLabel: props.closeLabel ?? messages.value.close }, slots)
  },
}) as unknown as typeof ToastProvider

const ToastSurface = withAnimatedOverlayPart(ToastRoot, { frame: false, trackAnchor: false, compress: true })

export const UIToast = defineComponent({
  name: 'UIToast',
  inheritAttrs: false,
  props: { icon: [Object, Function] as PropType<Component> },
  setup(props, { attrs, slots }) {
    return () => h(ToastSurface as Component, attrs, hasCustomControlContent(attrs, slots)
      ? slots
      : { default: ({ toast }: ToastRootSlotProps) => [
        (props.icon || toast?.kind === 'success') &&
          h(UIItemIcon, { icon: props.icon ?? SuccessIcon, class: 'opus-toast__status-icon' }),
        h(ToastTitle),
        toast?.description && h(ToastDescription),
        h(ToastClose as Component, { asChild: true }, () => h(UIButton, { size: 'sm', variant: 'ghost', icon: CloseIcon })),
      ] })
  },
}) as unknown as { new(): InstanceType<typeof ToastRoot> & { $props: { icon?: Component } } }
