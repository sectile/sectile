import { Anchor, type AnchorProps, type AnchorExpose } from '@sectile/vue/primitive'
import { defineComponent, h, mergeProps, shallowRef, type Component, type PropType, type VNodeProps } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import { linkProps, useLinkRenderer, type LinkDestination, type LinkPrefetchProps } from '../shared/link-component'
import UIItemIcon from '../shared/UIItemIcon.vue'

type AnchorInstance = InstanceType<typeof Anchor>
type AnchorLinkProps = AnchorInstance['$props'] & LinkPrefetchProps & {
  to?: LinkDestination | undefined
  external?: boolean | undefined
  replace?: boolean | undefined
  icon?: Component | undefined
  /** When the link shows its underline: in running text only (`auto`), always, or on hover and focus only. */
  underline?: AnchorUnderline | undefined
}

export type AnchorUnderline = 'auto' | 'always' | 'hover'

export const UIAnchor = defineComponent({
  name: 'UIAnchor',
  inheritAttrs: false,
  props: {
    ...linkProps,
    disabled: Boolean,
    asChild: Boolean,
    icon: [Object, Function] as PropType<Component>,
    underline: { type: String as PropType<AnchorUnderline>, default: 'auto' },
  },
  setup(props, { attrs, slots, expose }) {
    const anchor = shallowRef<AnchorExpose | null>(null)
    const renderLink = useLinkRenderer()
    expose({
      get element() { return anchor.value?.element ?? null },
      focus(options?: FocusOptions) { anchor.value?.focus(options) },
    } satisfies AnchorExpose)
    return () => {
      const current = attrs['current']
      const feedback = interactionStyleAttributes({ disabled: props.disabled, selected: Boolean(current && current !== 'false') })
      return renderLink(props, attrs, link => h(Anchor, mergeProps(attrs, {
        ref: anchor,
        class: 'opus-anchor',
        disabled: props.disabled,
        asChild: props.asChild,
        ...feedback,
        'data-underline': props.underline === 'auto' ? undefined : props.underline,
        // An absent href lets an adopted anchor supply its own destination.
        ...(link['href'] === undefined ? {} : link),
      }) as AnchorProps & VNodeProps, props.icon && !props.asChild ? {
        ...slots,
        default: () => [h(UIItemIcon, { icon: props.icon!, class: 'opus-anchor__icon' }), slots['default']?.()],
      } : slots), props.disabled || props.asChild)
    }
  },
}) as unknown as { new(): AnchorInstance & { $props: AnchorLinkProps } }
