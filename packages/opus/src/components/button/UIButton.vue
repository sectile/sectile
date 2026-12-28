<script lang="ts">
import { Comment, Fragment, Text, Transition, computed, defineComponent, h, inject, isVNode, mergeProps, ref, renderSlot, vShow, watch, withDirectives, type Component, type PropType, type SlotsType, type VNode } from 'vue'
import UISpinner from '../progress/UISpinner.vue'
import { buttonRecipe, type ControlSize } from '../shared/control.style'
import { linkProps, useLinkComponent, type LinkDestination, type LinkPrefetchProps } from '../shared/link-component'
import { actionFeedback, type ActionBinding } from '../headless/action-binding'
import { createDOMActionSource } from '../headless/action-source'
import { roleAttributes, type ButtonLayout } from '../../styles/style-roles'
import { interactionStyleAttributes } from '../../styles/interaction.state'

export interface UIButtonProps extends LinkPrefetchProps {
  id?: string | undefined
  type?: 'button' | 'reset' | 'submit'
  disabled?: boolean
  loading?: boolean
  action?: ActionBinding | undefined
  block?: boolean
  label?: string | undefined
  icon?: Component | undefined
  trailingIcon?: Component | undefined
  variant?: 'solid' | 'soft' | 'outline' | 'ghost'
  /** The color role. Without one, solid and soft buttons use the accent and outline and ghost buttons use the text color. */
  tone?: 'accent' | 'neutral' | 'success' | 'warning' | 'danger' | undefined
  size?: ControlSize
  layout?: ButtonLayout | undefined
  href?: string | undefined
  to?: LinkDestination | undefined
  target?: string | undefined
  rel?: string | undefined
  download?: string | boolean | undefined
  external?: boolean
}

function hasContent(content: unknown): boolean {
  if (Array.isArray(content)) return content.some(hasContent)
  if (typeof content === 'string') return Boolean(content.trim())
  if (!isVNode(content)) return typeof content === 'number'
  if (content.type === Text || content.type === Fragment) return hasContent(content.children)
  return content.type !== Comment
}

export default defineComponent({
  inheritAttrs: false,
  props: {
    id: String as PropType<string | undefined>,
    type: { type: String as PropType<UIButtonProps['type']>, default: 'button' },
    disabled: Boolean,
    loading: Boolean,
    action: Object as PropType<ActionBinding | undefined>,
    block: Boolean,
    label: String as PropType<string | undefined>,
    icon: [Object, Function] as PropType<Component | undefined>,
    trailingIcon: [Object, Function] as PropType<Component | undefined>,
    variant: { type: String as PropType<UIButtonProps['variant']>, default: 'solid' },
    tone: String as PropType<UIButtonProps['tone']>,
    size: { type: String as PropType<UIButtonProps['size']>, default: 'md' },
    layout: String as PropType<ButtonLayout | undefined>,
    href: linkProps.href,
    to: linkProps.to,
    target: String as PropType<string | undefined>,
    rel: String as PropType<string | undefined>,
    download: [String, Boolean] as PropType<string | boolean | undefined>,
    external: Boolean,
    prefetch: linkProps.prefetch,
    prefetchOn: linkProps.prefetchOn,
    noPrefetch: linkProps.noPrefetch,
  },
  emits: { click: (_event: MouseEvent) => true },
  slots: Object as SlotsType<{
    default?: () => VNode[]; leading?: () => VNode[]; trailing?: () => VNode[]
    loading?: () => VNode[]; decoration?: () => VNode[]
  }>,
  setup(props, { attrs, emit, slots }) {
    const linkComponent = useLinkComponent()
    const destination = computed(() => props.to ?? props.href)
    const isLink = computed(() => destination.value != null)
    const command = computed(() => !isLink.value && props.type === 'button' ? props.action : undefined)
    const parentFeedback = inject(actionFeedback, undefined)
    const pending = computed(() => props.loading || Boolean(command.value?.pending.value || parentFeedback?.value))
    const unavailable = computed(() => props.loading || command.value?.canInvoke.value === false)
    let target: HTMLElement | undefined
    const source = createDOMActionSource({ focusTarget: () => target, feedbackTarget: () => target })
    const nativeHref = computed(() => typeof destination.value === 'string' ? destination.value : props.href)
    const routerLink = computed(() => isLink.value && !props.disabled && !props.loading
      && (props.download == null || props.download === false) ? linkComponent : null)
    const rootElement = computed(() => routerLink.value ?? (isLink.value ? 'a' : 'button'))
    // A replaced root cannot finish the previous spinner's leave transition.
    const retainSpinner = ref(pending.value)
    watch([pending, rootElement], ([active, element], [, previousElement]) => {
      if (active || element !== previousElement) retainSpinner.value = active
    })
    const linkDisabled = computed(() => isLink.value && (props.disabled || props.loading
      || (!routerLink.value && nativeHref.value == null)))
    const elementProps = computed(() => {
      if (!isLink.value) return { type: props.type, disabled: props.disabled }

      if (routerLink.value) {
        return {
          to: destination.value,
          target: props.target,
          rel: props.rel,
          external: props.external,
          prefetch: props.prefetch,
          prefetchOn: props.prefetchOn,
          noPrefetch: props.noPrefetch,
        }
      }

      if (linkDisabled.value) return { role: 'link', tabindex: -1 }

      return {
        href: nativeHref.value,
        target: props.target,
        rel: props.rel ?? (props.target === '_blank' ? 'noopener noreferrer' : undefined),
        download: props.download,
      }
    })

    function onClick(event: MouseEvent) {
      if (unavailable.value || props.disabled || linkDisabled.value) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      const action = command.value
      if (action) target = event.currentTarget as HTMLElement
      emit('click', event)
      if (!event.defaultPrevented && !props.disabled && !props.loading && action?.canInvoke.value) {
        return action.invoke(source)
      }
    }

    return () => {
      const label = renderSlot(slots, 'default')
      const leading = renderSlot(slots, 'leading', {}, () => props.icon ? [h(props.icon, { focusable: false })] : [])
      const trailing = renderSlot(slots, 'trailing', {}, () => props.trailingIcon ? [h(props.trailingIcon, { focusable: false })] : [])
      const hasLeading = hasContent(leading)
      const hasTrailing = hasContent(trailing)
      const iconOnly = hasLeading !== hasTrailing && !hasContent(label)
      const content = h('span', { ...roleAttributes('button', 'content'), 'data-hidden': pending.value || undefined }, [
        hasLeading ? h('span', { ...roleAttributes('button', 'icon'), 'aria-hidden': true }, [leading]) : null,
        label,
        hasTrailing ? h('span', { ...roleAttributes('button', 'icon'), 'aria-hidden': true }, [trailing]) : null,
      ])
      const spinner = h(Transition, {
        name: 'opus-button-loading',
        persisted: true,
        onAfterLeave: () => { if (!pending.value) retainSpinner.value = false },
      }, () => retainSpinner.value
        ? withDirectives(h('span', { ...roleAttributes('button', 'spinner'), 'aria-hidden': true }, [
          h('span', roleAttributes('button', 'icon'), [renderSlot(slots, 'loading', {},
            () => [h(UISpinner, { variant: iconOnly ? 'spoke' : 'wave' })])]),
        ]), [[vShow, pending.value]])
        : null)
      const interactionDisabled = props.disabled || !pending.value && (unavailable.value || linkDisabled.value)
      const rootProps = mergeProps({
        ...attrs, ...elementProps.value,
        ...interactionStyleAttributes({ disabled: interactionDisabled, pending: pending.value }),
        ...(props.id !== undefined ? { id: props.id } : {}),
        ...(props.label !== undefined ? { 'aria-label': props.label } : {}),
        ...(pending.value ? { 'aria-busy': true } : {}),
        ...(unavailable.value || linkDisabled.value ? { 'aria-disabled': true } : {}),
      }, buttonRecipe({
        interaction: interactionDisabled ? 'disabled' : undefined,
        activity: pending.value ? 'loading' : undefined,
        width: props.block && !iconOnly ? 'block' : undefined,
        appearance: props.variant,
        tone: props.tone,
        size: props.size,
        layout: props.layout,
        shape: iconOnly ? 'square' : undefined,
        edges: iconOnly ? undefined : hasLeading ? hasTrailing ? 'both' : 'start' : hasTrailing ? 'end' : undefined,
      }).root, routerLink.value ? { onClickCapture: onClick } : { onClick })

      const children = [content, spinner]
      if (slots.decoration) children.push(renderSlot(slots, 'decoration'))
      if (routerLink.value) return h(routerLink.value, rootProps, { default: () => children })
      return h(rootElement.value, rootProps, children)
    }
  },
})
</script>
