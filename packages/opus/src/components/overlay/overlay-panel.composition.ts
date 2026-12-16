import { AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal, AlertDialogRoot, AlertDialogTitle, AlertDialogTrigger, type AlertDialogRootProps } from '@sectile/vue/alert-dialog'
import { DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger, type DialogRootProps, type DialogRootSlotProps } from '@sectile/vue/dialog'
import { DrawerDescription, DrawerHandle, DrawerOverlay, DrawerPortal, DrawerRoot, DrawerTitle, DrawerTrigger, type DrawerRootProps } from '@sectile/vue/drawer'
import { createPopoverHover, PopoverArrow, PopoverDescription, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger, type PopoverHover, type PopoverRootProps } from '@sectile/vue/popover'
import { useHostActive } from '@sectile/vue/host-provider'
import { computed, defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch, type Component, type PropType, type VNodeChild } from 'vue'
import UIButton from '../button/UIButton.vue'
import { controlFlag } from '../shared/control.attributes'
import { useControlValue } from '../shared/control-model'
import { useMessages } from '../shared/opus.messages'
import { actionSourceElement } from '../headless/action-source'
import UIAlertDialogContent from './UIAlertDialogContent.vue'
import UIDialogContent from './UIDialogContent.vue'
import UIDrawerContent from './UIDrawerContent.vue'
import UISheetContent from './UISheetContent.vue'
import OverlayFeedbackRegion from './OverlayFeedbackRegion.vue'
import { OverlayLayerScope, withOverlayLayerPart } from './overlay-layer.style'
import type { OverlayListeners } from './overlay.events'
import { PopoverPanel, type PopoverPanelOptions } from './popover-panel'
import { provideOverlayTriggerScope, withOverlayTrigger } from './overlay-trigger'
import { overlayCloseBlocked, overlayRuntime, type OverlayController, type OverlayFeedbackState } from './overlay.controller'
import { overlayMessages } from './overlay.messages'

type PanelOptions = { title?: string; description?: string; triggerLabel?: string; triggerIcon?: Component; panelClass?: string }
type ClosablePanel = { showClose?: boolean; closeLabel?: string }
type PopoverOptions = Omit<PopoverRootProps, 'hover'> & PopoverPanelOptions & {
  dismissible?: boolean
  /** `hover` also opens from a resting pointer, through the popover owner. */
  mode?: 'click' | 'hover'
  openDelay?: number
  closeDelay?: number
}
type MovablePanel = { movable?: boolean; moveLabel?: string; rememberPosition?: boolean }
type PanelEvents = OverlayListeners & { 'onUpdate:open'?: (open: boolean) => void }
type PanelReady<Data> = { ready: true; data: Data } | { ready: false; data: undefined }
type PanelScope = DialogRootSlotProps & { close(): Promise<void> }
type PanelSlot<Data> = (state: PanelScope & { ready: true; data: Data }) => VNodeChild
type PanelInstance<Props, Data> = {
  $props: Props
  $slots: {
    default?: (state: PanelScope & PanelReady<Data>) => VNodeChild
    trigger?: (state: PanelScope & PanelReady<Data>) => VNodeChild
    body?: PanelSlot<Data>
    actions?: PanelSlot<Data>
    'footer-leading'?: PanelSlot<Data>
    feedback?: (state: OverlayFeedbackState) => VNodeChild
  }
  requestClose(): void
}
type AsyncMode<Props> = Omit<Props, 'open' | 'defaultOpen' | 'presentation'> &
  ('presentation' extends keyof Props ? { presentation?: 'overlay' } : object)
type PanelProps<Props, Input, Data> =
  | (Omit<Props, keyof OverlayListeners> & PanelOptions & PanelEvents & { controller?: never })
  | (AsyncMode<Omit<Props, keyof OverlayListeners>> & PanelOptions & PanelEvents & {
    controller: OverlayController<Input, Data>
    open?: never
    defaultOpen?: never
  })
type AsyncPanelComponent<Props> = new <Input = never, Data = undefined>(props: PanelProps<Props, Input, Data>) =>
  PanelInstance<PanelProps<Props, Input, Data>, Data>

type AttachedController = OverlayController<never, unknown>

function focusReturnCandidate(element: unknown): HTMLElement | undefined {
  if (typeof HTMLElement === 'undefined' || !(element instanceof HTMLElement)) return
  if (element.isConnected && element.getClientRects().length && !element.closest('[hidden]')
    && !element.matches(":disabled, [aria-disabled='true']")
    && element.ownerDocument.defaultView?.getComputedStyle(element).visibility === 'visible') return element
  return undefined
}

function focusCandidate(element: unknown): HTMLElement | undefined {
  const candidate = focusReturnCandidate(element)
  if (candidate && !candidate.closest('[inert]')) return candidate
  return undefined
}

function withPanelComposition<Props>(root: Component, parts: {
  trigger: Component
  portal: Component
  overlay?: Component
  content: Component
  title: Component
  description: Component
  decoration?: Component
  sheet?: boolean
  positioned?: boolean
  movable?: boolean
}): AsyncPanelComponent<Props> {
  const Trigger = withOverlayTrigger(parts.trigger)
  const StyledTrigger = withOverlayTrigger(parts.trigger, true)
  const Overlay = parts.overlay && withOverlayLayerPart(parts.overlay)
  return defineComponent({
    inheritAttrs: false,
    props: {
      title: String,
      description: String,
      triggerLabel: String,
      triggerIcon: [Object, Function] as PropType<Component>,
      panelClass: String,
      controller: Object as PropType<AttachedController>,
    },
    emits: { 'update:open': (_value: boolean) => true },
    setup(props, { attrs, slots, expose, emit }) {
      const handle = shallowRef<{ requestClose(): void }>()
      const controller = shallowRef<AttachedController>()
      const mounted = ref(false)
      const hostActive = useHostActive()
      const messages = useMessages('overlay', overlayMessages)
      const runtime = computed(() => controller.value?.[overlayRuntime])
      // Always provided, so a nested overlay's close buttons never read an outer overlay's state.
      provide(overlayCloseBlocked, computed(() => runtime.value?.settling.value === true))
      const popover = parts.content === PopoverPanel
      const popoverOpen = popover ? useControlValue(() => controlFlag(attrs['open']),
        controlFlag(attrs['defaultOpen'] ?? attrs['default-open']) ?? false, value => emit('update:open', value)) : undefined
      const trigger = provideOverlayTriggerScope(computed(() => runtime.value?.feedback.value))
      // A new timing object reconnects the popover, so reuse it while the delays are unchanged.
      let hover: PopoverHover | undefined
      function hoverTiming(openDelay: number, closeDelay: number) {
        if (hover?.openDelay !== openDelay || hover.closeDelay !== closeDelay) hover = createPopoverHover({ openDelay, closeDelay })
        return hover
      }
      let admitted = false
      let closeReason: string | undefined
      let beforeOpen: HTMLElement | undefined
      let rootKey = 0
      const preparationAnchor = shallowRef<HTMLElement>()
      const positioning = () => parts.positioned && attrs['position'] !== false
      function anchor() {
        return focusCandidate(attrs['anchor']) ?? focusCandidate(trigger.anchor.value) ?? focusCandidate(trigger.currentTrigger())
      }
      const port = {
        available: () => mounted.value && hostActive.value && attrs['presentation'] !== 'inline'
          && (!positioning() || Boolean(preparationAnchor.value ? focusCandidate(preparationAnchor.value) : anchor())),
        presented: () => admitted,
        message: (key: 'loading' | 'loadFailed') => messages.value[key],
      }
      watch(() => props.controller, (next, previous, onCleanup) => {
        if (next !== previous) {
          rootKey++
          admitted = false
        }
        const detach = next?.[overlayRuntime].attach(port)
        controller.value = detach ? next : undefined
        if (detach) onCleanup(detach)
      }, { immediate: true, flush: 'sync' })
      watch(() => runtime.value?.feedback.value, (feedback, _, onCleanup) => {
        if (!positioning()) return
        if (feedback?.status === 'pending') {
          preparationAnchor.value = anchor()
          const node = preparationAnchor.value
          if (!node) return
          const observer = new MutationObserver(() => runtime.value?.availabilityChanged(port))
          observer.observe(node.ownerDocument, { childList: true, subtree: true })
          for (let target: HTMLElement | null = node; target; target = target.parentElement) {
            observer.observe(target, { attributeFilter: ['class', 'style', 'hidden', 'inert', 'disabled', 'aria-disabled'] })
          }
          onCleanup(() => observer.disconnect())
        } else {
          const prepared = preparationAnchor.value
          void nextTick(() => {
            if (!runtime.value?.view.value.ready && runtime.value?.feedback.value?.status !== 'pending'
              && preparationAnchor.value === prepared) preparationAnchor.value = undefined
          })
        }
      }, { flush: 'sync' })
      watch(() => port.available(), () => runtime.value?.availabilityChanged(port), { flush: 'sync' })
      watch(() => controller.value?.open.value, (open, previous) => {
        if (open === undefined || open === (previous ?? false)) return
        if (open) beforeOpen = focusCandidate(document.activeElement)
        else preparationAnchor.value = undefined
        if (mounted.value) emit('update:open', open)
      }, { flush: 'sync' })
      onMounted(() => { mounted.value = true })
      onBeforeUnmount(() => { mounted.value = false })

      function close() {
        if (controller.value) return controller.value.close()
        handle.value?.requestClose()
        return Promise.resolve()
      }
      expose({ requestClose: () => { void close() } })

      function requestChange(value: boolean) {
        const reason = closeReason
        closeReason = undefined
        if (!props.controller) {
          if (popoverOpen) return popoverOpen.set(value)
          return emit('update:open', value)
        }
        const current = runtime.value
        if (!current) return
        if (value) return current.trigger.invoke(trigger.claimTrigger() ?? trigger.defaultTrigger())
        // Escape, outside interaction, close buttons, swipes and trigger toggles (reported as `programmatic`)
        // wait for `closeAfter` work to settle; a closing ancestor layer cancels the work instead.
        if (!current.settling.value || reason === 'ancestor-closed') return close()
      }

      return () => {
        const current = runtime.value
        const view = current?.view.value
        const { open: _open, defaultOpen: _defaultOpen, 'default-open': _defaultOpenKebab, ...controlled } = attrs
        const attributes: Readonly<Record<string, unknown>> = props.controller ? {
          ...controlled,
          open: view?.open ?? false,
          ...(positioning() && view?.open && preparationAnchor.value ? { anchor: preparationAnchor.value } : {}),
          // The active modal can make its opener inert until its own close releases the layer.
          restoreFocusTarget: focusReturnCandidate(attrs['restoreFocusTarget'] ?? attrs['restore-focus-target'])
            ?? focusReturnCandidate(actionSourceElement(view?.ready ? view.source : undefined, 'focusTarget'))
            ?? beforeOpen,
        } : popoverOpen ? { ...controlled, open: popoverOpen.value.value } : attrs

        const {
          showClose, 'show-close': showCloseKebab, closeLabel, 'close-label': closeLabelKebab,
          closeButton, 'close-button': closeButtonKebab, panelWidth, 'panel-width': panelWidthKebab, dismissible,
          mode, openDelay, 'open-delay': openDelayKebab, closeDelay, 'close-delay': closeDelayKebab,
          movable, moveLabel, 'move-label': moveLabelKebab, rememberPosition, 'remember-position': rememberPositionKebab,
          size, block, ...bindings
        } = attributes
        const dismissOnEscapeOrOutside = popover ? controlFlag(dismissible) : undefined
        const dismissalDefaults = dismissOnEscapeOrOutside === undefined ? {} : {
          closeOnEscape: dismissOnEscapeOrOutside,
          closeOnInteractOutside: dismissOnEscapeOrOutside,
        }
        const inline = bindings['presentation'] === 'inline'
        const decorate = parts.sheet ? controlFlag(bindings['swipeToDismiss'] ?? bindings['swipe-to-dismiss']) : true
        const panelProps = parts.sheet ? { size, block: controlFlag(block) } : {
          ...(popover ? { closeButton: controlFlag(closeButton ?? closeButtonKebab), panelWidth: panelWidth ?? panelWidthKebab }
            : { showClose: controlFlag(showClose ?? showCloseKebab) }),
          closeLabel: closeLabel ?? closeLabelKebab,
          ...(parts.movable ? {
            movable: controlFlag(movable),
            moveLabel: moveLabel ?? moveLabelKebab,
            rememberPosition: controlFlag(rememberPosition ?? rememberPositionKebab),
          } : {}),
        }
        const overlay = h(root, mergeProps({
          ref: handle,
          key: rootKey,
          'onUpdate:open': requestChange,
          // The root reports the reason synchronously before the `update:open` it belongs to.
          onCloseRequest(reason: string) { closeReason = reason },
          onAfterClose() {
            admitted = false
            current?.afterClose(port)
          },
        }, { ...(popover && mode === 'hover' ? {
          // The popover owner opens from a resting pointer; Opus keeps its longer close grace.
          hover: hoverTiming(Number(openDelay ?? openDelayKebab ?? 0), Number(closeDelay ?? closeDelayKebab ?? 180)),
        } : {}),
          ...dismissalDefaults, ...bindings }), {
          default: (state: DialogRootSlotProps) => {
            if (state.presentation?.phase === 'active') admitted = true
            const ready = !props.controller || view?.ready === true
            const slotState = { ...state, close, ready, data: view?.data }
            const render = () => {
              if (slots['default']) return slots['default'](slotState)

              const panel = () => h(parts.content, { ...panelProps, class: props.panelClass }, {
                default: () => [
                  decorate && parts.decoration && h(parts.decoration),
                  props.title && h(parts.title, null, () => props.title),
                  props.description && h(parts.description, null, () => props.description),
                  ready && slots['body']?.(slotState),
                ],
                ...(ready && slots['actions'] ? { actions: () => slots['actions']?.(slotState) } : {}),
                ...(ready && slots['footer-leading'] ? { 'footer-leading': () => slots['footer-leading']?.(slotState) } : {}),
              })
              return [
                !inline && (slots['trigger'] || props.triggerLabel) && h(slots['trigger'] ? Trigger : StyledTrigger, { asChild: true }, () =>
                  slots['trigger']?.(slotState) ?? h(UIButton, { variant: 'outline', icon: props.triggerIcon }, () => props.triggerLabel)),
                inline ? panel() : h(parts.portal, null, () => [Overlay && h(Overlay), panel()]),
              ]
            }
            if (!Overlay) return render()
            const order = state.presentation?.order ?? undefined
            return h(OverlayLayerScope, order === undefined ? {} : { order }, render)
          },
        })
        return current ? [
          overlay,
          h(OverlayFeedbackRegion, {
            ...(current.feedback.value === undefined ? {} : { state: current.feedback.value }), messages: current.messages,
          }, slots['feedback'] ? { default: slots['feedback'] } : {}),
        ] : overlay
      }
    },
  }) as unknown as AsyncPanelComponent<Props>
}

const drawerParts = { trigger: DrawerTrigger, portal: DrawerPortal, overlay: DrawerOverlay, title: DrawerTitle, description: DrawerDescription }

export const UIDialog = withPanelComposition<DialogRootProps & ClosablePanel & MovablePanel>(DialogRoot, {
  trigger: DialogTrigger, portal: DialogPortal, overlay: DialogOverlay, content: UIDialogContent,
  title: DialogTitle, description: DialogDescription, movable: true,
})
export const UIAlertDialog = withPanelComposition<AlertDialogRootProps>(AlertDialogRoot, {
  trigger: AlertDialogTrigger, portal: AlertDialogPortal, overlay: AlertDialogOverlay, content: UIAlertDialogContent,
  title: AlertDialogTitle, description: AlertDialogDescription,
})
export const UIDrawer = withPanelComposition<DrawerRootProps & ClosablePanel>(DrawerRoot, {
  ...drawerParts, content: UIDrawerContent,
})
export const UISheet = withPanelComposition<DrawerRootProps & { size?: 'sm' | 'md' | 'lg'; block?: boolean }>(DrawerRoot, {
  ...drawerParts, content: UISheetContent, decoration: DrawerHandle, sheet: true,
})
export const UIPopover: AsyncPanelComponent<PopoverOptions> = withPanelComposition<PopoverOptions>(PopoverRoot, {
  trigger: PopoverTrigger, portal: PopoverPortal, content: PopoverPanel, decoration: PopoverArrow,
  title: PopoverTitle, description: PopoverDescription, positioned: true,
})
