import { AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal, AlertDialogRoot, AlertDialogTitle, AlertDialogTrigger, type AlertDialogRootProps } from '@sectile/vue/alert-dialog'
import { DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger, type DialogRootProps, type DialogRootSlotProps, type LayerCloseReason, type PopupOpenChangeRequestDetails } from '@sectile/vue/dialog'
import { DrawerDescription, DrawerOverlay, DrawerPortal, DrawerRoot, DrawerTitle, DrawerTrigger, type DrawerRootProps } from '@sectile/vue/drawer'
import { createPopoverHover, PopoverArrow, PopoverDescription, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger, type PopoverHover, type PopoverRootProps } from '@sectile/vue/popover'
import { useHostActive } from '@sectile/vue/host-provider'
import { computed, defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowReactive, shallowRef, watch, type Component, type PropType, type VNodeChild } from 'vue'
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
import type { ControlledOverlay } from './controlled-overlay'
import type { OverlayListeners } from './overlay.events'
import { provideOverlaySheet } from './overlay-sheet'
import { PopoverPanel, type PopoverPanelOptions } from './popover-panel'
import { provideOverlayTriggerScope, withOverlayTrigger } from './overlay-trigger'
import { overlayCloseBlocked, overlayPanelRoot, overlayRuntime, type OverlayController, type OverlayFeedbackState } from './overlay.controller'
import { overlayMessages } from './overlay.messages'
import { popoverDelays } from './overlay-hover-delays'

type PanelOptions = { title?: string; description?: string; triggerLabel?: string; triggerIcon?: Component; panelClass?: string }
type ClosablePanel = { showClose?: boolean; closeLabel?: string }
type SwitchingPanel = {
  /** Presents the panel as a sheet at the bottom of a narrow screen. The app provider sets that width. */
  sheet?: boolean
}
type PopoverOptions = Omit<PopoverRootProps, 'hover' | 'sheet'> & PopoverPanelOptions & (
  /** `hover` also opens from a resting pointer, through the popover owner. A popover that does is never a sheet. */
  { mode?: 'click' } & SwitchingPanel | { mode?: 'click' | 'hover'; sheet?: never }
) & {
  openDelay?: number
  closeDelay?: number
  /** `false` renders the composed popover in place instead of in the portal target. */
  portal?: boolean
}
type MovablePanel = { movable?: boolean; moveLabel?: string; rememberPosition?: boolean }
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
  requestClose(reason?: LayerCloseReason): void
}
type ReplacedProps = 'open' | 'inline' | keyof OverlayListeners
/** Refused by name, because a template accepts an unknown prop or `v-model` without an error. */
type PanelEvents = OverlayListeners & { open?: never; 'onUpdate:open'?: never; inline?: never }
// It distributes over the options, so a combination that excludes another stays excluded.
type PanelProps<Props, Input, Data> = Props extends unknown ?
  | (Omit<Props, ReplacedProps> & PanelOptions & PanelEvents & { controller?: never })
  | (Omit<Props, 'defaultOpen' | ReplacedProps> & PanelOptions & PanelEvents & {
    controller: OverlayController<Input, Data> | ControlledOverlay
    defaultOpen?: never
  }) : never
type AsyncPanelComponent<Props> = new <Input = never, Data = undefined>(props: PanelProps<Props, Input, Data>) =>
  PanelInstance<PanelProps<Props, Input, Data>, Data>

type OpenListener = { 'onUpdate:open'?: (open: boolean) => void }
/** A panel whose open state another Opus component owns. Applications open a panel through its trigger or a controller. */
type ControlledPanelComponent<Props> = new (props: Props & PanelOptions & OverlayListeners & OpenListener) =>
  PanelInstance<Props & PanelOptions & OverlayListeners & OpenListener, undefined>

type AttachedController = Pick<OverlayController<never, unknown>, 'open' | 'close' | typeof overlayRuntime>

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

interface PanelParts {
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
  /** The `sheet` option turns the panel into a sheet on a narrow screen. */
  switches?: boolean
}

function withPanelComposition<Props>(root: Component, parts: PanelParts): AsyncPanelComponent<Props>
function withPanelComposition<Props>(root: Component, parts: PanelParts, owned: true): ControlledPanelComponent<Props>
function withPanelComposition(root: Component, parts: PanelParts, owned = false): unknown {
  const Trigger = withOverlayTrigger(parts.trigger)
  const StyledTrigger = withOverlayTrigger(parts.trigger, true)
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
    // Declared only where it is emitted, so the untyped listener of another panel is seen and dropped below.
    emits: (owned ? ['update:open'] : []) as ['update:open'],
    setup(props, { attrs, slots, expose, emit }) {
      const handle = shallowRef<{ requestClose(reason?: LayerCloseReason): void }>()
      const controller = shallowRef<AttachedController>()
      const mounted = ref(false)
      const hostActive = useHostActive()
      const messages = useMessages('overlay', overlayMessages)
      const runtime = computed(() => controller.value?.[overlayRuntime])
      // Always provided, so a nested overlay's close buttons never read an outer overlay's state.
      provide(overlayCloseBlocked, computed(() => runtime.value?.settling.value === true))
      // Attributes are not reactive, so the root's slot writes what they say before the panel in it renders.
      const panelRoot = shallowReactive({ open: false, modal: false, swipe: false })
      provide(overlayPanelRoot, panelRoot)
      const popover = parts.positioned === true
      const ignored = owned ? [] : ['open', 'onUpdate:open', 'inline'].filter(name => name in attrs)
      if (ignored.length) console.warn(`An overlay ignores ${ignored.join(', ')}. Open it with its trigger or a \`useOverlay\` controller.`)
      const report = (value: boolean) => { if (owned) emit('update:open', value) }
      const ownedOpen = () => owned ? controlFlag(attrs['open']) : undefined
      const popoverOpen = popover ? useControlValue(ownedOpen,
        controlFlag(attrs['defaultOpen'] ?? attrs['default-open']) ?? false, report) : undefined
      const sheet = parts.switches ? provideOverlaySheet({
        wanted: () => attrs['sheet'] === undefined || attrs['mode'] === 'hover' ? undefined : controlFlag(attrs['sheet']) === true,
        open: () => props.controller ? runtime.value?.view.value.open === true : popoverOpen ? popoverOpen.value.value : ownedOpen(),
        defaultOpen: controlFlag(attrs['defaultOpen'] ?? attrs['default-open']),
      }) : undefined
      // A panel that is still being prepared for a resting pointer does not open once that pointer has gone.
      let hoverOpening = false
      const trigger = provideOverlayTriggerScope(computed(() => runtime.value?.feedback.value), () => {
        if (hoverOpening && runtime.value?.view.value.open === false) void close()
        hoverOpening = false
      })
      // A new timing object reconnects the popover, so reuse it while the delays are unchanged.
      let hover: PopoverHover | undefined
      function hoverTiming(openDelay: number, closeDelay: number) {
        if (hover?.openDelay !== openDelay || hover.closeDelay !== closeDelay) hover = createPopoverHover({ openDelay, closeDelay })
        return hover
      }
      let admitted = false
      let beforeOpen: HTMLElement | undefined
      let beforeExit: HTMLElement | undefined
      let rootKey = 0
      const preparationAnchor = shallowRef<HTMLElement>()
      // Coordinates need no element to measure.
      const positioning = () => parts.positioned && attrs['position'] !== false && (attrs['anchorRect'] ?? attrs['anchor-rect']) === undefined
      // The open panel itself makes its anchor inert when it is modal, which is no reason to close it.
      const anchorCandidate = (element: unknown) => runtime.value?.view.value.open ? focusReturnCandidate(element) : focusCandidate(element)
      const anchors = () => [attrs['anchor'], trigger.anchor.value, trigger.currentTrigger()]
      function anchor() {
        for (const element of anchors()) {
          const candidate = anchorCandidate(element)
          if (candidate) return candidate
        }
        return undefined
      }
      const port = {
        anchors: () => positioning() ? anchors() : [],
        available: () => mounted.value && hostActive.value && (!positioning() || Boolean(preparationAnchor.value ? anchorCandidate(preparationAnchor.value) : anchor())),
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
        // The exit can return focus to an earlier opener before a panel that waits for it opens.
        if (feedback?.status === 'pending') {
          const focused = runtime.value?.view.value.ready ? focusCandidate(document.activeElement) : undefined
          beforeExit = focused?.closest('[data-state="closed"]') ? undefined : focused
        }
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
      // Only a controller asks whether the anchor can be used, and finding out lays out the page.
      watch(() => runtime.value !== undefined && port.available(), () => runtime.value?.availabilityChanged(port), { flush: 'sync' })
      watch(() => controller.value?.open.value, (open, previous) => {
        if (open === undefined || open === (previous ?? false)) return
        if (open) beforeOpen = focusCandidate(beforeExit) ?? focusCandidate(document.activeElement)
        else preparationAnchor.value = undefined
      }, { flush: 'sync' })
      onMounted(() => { mounted.value = true })
      onBeforeUnmount(() => { mounted.value = false })

      function close() {
        if (controller.value) return controller.value.close()
        handle.value?.requestClose()
        return Promise.resolve()
      }
      expose({
        requestClose(reason?: LayerCloseReason) {
          // Nothing is open to ask about, so only the preparation ends.
          if (controller.value && !controller.value.open.value) void close()
          else handle.value?.requestClose(reason)
        },
      })

      function requestChange(value: boolean) {
        if (!props.controller) {
          if (popoverOpen) return popoverOpen.set(value)
          return report(value)
        }
        const current = runtime.value
        if (!current) return
        if (value) return current.trigger.invoke(trigger.claimTrigger() ?? trigger.defaultTrigger())
        return close()
      }

      return () => {
        const current = runtime.value
        const view = current?.view.value
        const { open: _open, 'onUpdate:open': _listener, inline: _inline, ...own } = attrs
        const { defaultOpen: _defaultOpen, 'default-open': _defaultOpenKebab, ...controlled } = own
        const attributes: Readonly<Record<string, unknown>> = props.controller ? {
          ...controlled,
          open: view?.open ?? false,
          // An anchor the application names stays its own to move.
          ...(positioning() && view?.open && preparationAnchor.value && !attrs['anchor'] ? { anchor: preparationAnchor.value } : {}),
          // The active modal can make its opener inert until its own close releases the layer.
          restoreFocusTarget: focusReturnCandidate(attrs['restoreFocusTarget'] ?? attrs['restore-focus-target'])
            ?? focusReturnCandidate(actionSourceElement(view?.ready ? view.source : undefined, 'focusTarget'))
            ?? beforeOpen,
        } : popoverOpen ? { ...controlled, open: popoverOpen.value.value } : owned ? attrs : own

        const {
          showClose, 'show-close': showCloseKebab, closeLabel, 'close-label': closeLabelKebab,
          panelWidth, 'panel-width': panelWidthKebab, portal,
          mode, openDelay, 'open-delay': openDelayKebab, closeDelay, 'close-delay': closeDelayKebab,
          movable, moveLabel, 'move-label': moveLabelKebab, rememberPosition, 'remember-position': rememberPositionKebab,
          size, block, sheet: _sheet, ...bindings
        } = attributes
        const inPlace = popover && controlFlag(portal) === false
        const swipe = controlFlag(bindings['swipeToDismiss'] ?? bindings['swipe-to-dismiss']) !== false
        const panelProps = {
          showClose: controlFlag(showClose ?? showCloseKebab),
          closeLabel: closeLabel ?? closeLabelKebab,
          ...(parts.sheet ? { size, block: controlFlag(block) } : {}),
          ...(popover ? { panelWidth: panelWidth ?? panelWidthKebab } : {}),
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
          // Closing by the user waits for `closeAfter` work to settle. A close by the owner or by an ancestor
          // layer cannot be refused; a closing ancestor cancels the work instead.
          onOpenChangeRequest(details: PopupOpenChangeRequestDetails) {
            if (!details.open && details.cancelable && current?.settling.value) details.cancel()
            hoverOpening = details.open && details.event?.type === 'pointerenter'
          },
          onAfterClose() {
            admitted = false
            current?.afterClose(port)
          },
        }, { ...(popover && mode === 'hover' ? {
          // The popover owner opens from a resting pointer; Opus supplies the delays.
          hover: hoverTiming(Number(openDelay ?? openDelayKebab ?? popoverDelays.openDelay), Number(closeDelay ?? closeDelayKebab ?? popoverDelays.closeDelay)),
        } : {}),
          ...bindings }, sheet?.bindings() ?? {}), {
          default: (state: DialogRootSlotProps & { readonly sheet?: boolean }) => {
            sheet?.present(state)
            Object.assign(panelRoot, { open: state.open, modal: controlFlag(bindings['modal']) === true || state.sheet === true, swipe })
            if (state.presentation?.phase === 'active') admitted = true
            const ready = !props.controller || view?.ready === true
            const slotState = { ...state, close, ready, data: view?.data }
            if (slots['default']) return slots['default'](slotState)

            const panel = () => h(parts.content, { ...panelProps, class: props.panelClass }, {
              default: () => [
                parts.decoration && h(parts.decoration),
                props.title && h(parts.title, null, () => props.title),
                props.description && h(parts.description, null, () => props.description),
                ready && slots['body']?.(slotState),
              ],
              ...(ready && slots['actions'] ? { actions: () => slots['actions']?.(slotState) } : {}),
              ...(ready && slots['footer-leading'] ? { 'footer-leading': () => slots['footer-leading']?.(slotState) } : {}),
            })
            return [
              (slots['trigger'] || props.triggerLabel) && h(slots['trigger'] ? Trigger : StyledTrigger, { asChild: true }, () =>
                slots['trigger']?.(slotState) ?? h(UIButton, { variant: 'outline', icon: props.triggerIcon }, () => props.triggerLabel)),
              h(parts.portal, inPlace ? { disabled: true } : null, () => [parts.overlay && h(parts.overlay), panel()]),
            ]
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
  })
}

type DialogOptions = Omit<DialogRootProps, 'sheet'> & SwitchingPanel & ClosablePanel & MovablePanel
const dialogParts: PanelParts = {
  trigger: DialogTrigger, portal: DialogPortal, overlay: DialogOverlay, content: UIDialogContent,
  title: DialogTitle, description: DialogDescription, movable: true, switches: true,
}
export const UIDialog = /* @__PURE__ */ withPanelComposition<DialogOptions>(DialogRoot, dialogParts)
export const ControlledDialog = /* @__PURE__ */ withPanelComposition<DialogOptions>(DialogRoot, dialogParts, true)
export const UIAlertDialog = /* @__PURE__ */ withPanelComposition<AlertDialogRootProps>(AlertDialogRoot, {
  trigger: AlertDialogTrigger, portal: AlertDialogPortal, overlay: AlertDialogOverlay, content: UIAlertDialogContent,
  title: AlertDialogTitle, description: AlertDialogDescription,
})
export const UIDrawer = /* @__PURE__ */ withPanelComposition<DrawerRootProps & ClosablePanel>(DrawerRoot, {
  trigger: DrawerTrigger, portal: DrawerPortal, overlay: DrawerOverlay, content: UIDrawerContent,
  title: DrawerTitle, description: DrawerDescription,
})
export const UISheet = /* @__PURE__ */ withPanelComposition<DrawerRootProps & ClosablePanel & { size?: 'sm' | 'md' | 'lg'; block?: boolean }>(DrawerRoot, {
  trigger: DrawerTrigger, portal: DrawerPortal, overlay: DrawerOverlay, content: UISheetContent,
  title: DrawerTitle, description: DrawerDescription, sheet: true,
})
const popoverParts: PanelParts = {
  trigger: PopoverTrigger, portal: PopoverPortal, content: PopoverPanel, decoration: PopoverArrow,
  title: PopoverTitle, description: PopoverDescription, positioned: true, switches: true,
}
export const UIPopover: AsyncPanelComponent<PopoverOptions> = /* @__PURE__ */ withPanelComposition<PopoverOptions>(PopoverRoot, popoverParts)
export const ControlledPopover = /* @__PURE__ */ withPanelComposition<PopoverOptions>(PopoverRoot, popoverParts, true)
