import { Anchor, type AnchorProps, type AnchorExpose } from '@sectile/vue/primitive'
import { defineComponent, h, mergeProps, shallowRef, type Component, type PropType, type VNodeProps } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import { linkProps, useLinkRenderer, type LinkPrefetchProps } from '../shared/link-component'
import UIItemIcon from '../shared/UIItemIcon.vue'

type AnchorInstance = InstanceType<typeof Anchor>
type AnchorLinkProps = AnchorInstance['$props'] & LinkPrefetchProps & {
  to?: RouteLocationRaw | undefined
  external?: boolean | undefined
  replace?: boolean | undefined
  icon?: Component | undefined
}

export const UIAnchor = defineComponent({
  name: 'UIAnchor',
  inheritAttrs: false,
  props: {
    ...linkProps,
    disabled: Boolean,
    asChild: Boolean,
    icon: [Object, Function] as PropType<Component>,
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
        class: 'ui-anchor',
        disabled: props.disabled,
        asChild: props.asChild,
        ...feedback,
        // An absent href lets an adopted anchor supply its own destination.
        ...(link['href'] === undefined ? {} : link),
      }) as AnchorProps & VNodeProps, props.icon && !props.asChild ? {
        ...slots,
        default: () => [h(UIItemIcon, { icon: props.icon!, class: 'ui-anchor__icon' }), slots['default']?.()],
      } : slots), props.disabled || props.asChild)
    }
  },
}) as unknown as { new(): AnchorInstance & { $props: AnchorLinkProps } }
