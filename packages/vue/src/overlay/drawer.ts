import { createDrawer, type DrawerConnection, type DrawerOptions, type DrawerSide } from '@sectile/dom/drawer'
import type { DefineSetupFnComponent, EmitsToProps, PublicProps, SlotsType, VNodeChild } from 'vue'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from './popup.js'
import type { PositionOptions } from '@sectile/dom/position'
import { createInlinePresentation } from './inline-presentation.js'
import { createHandlePart } from './surface-parts.js'
import {
  createPopupComponents,
  type PopupOpenChangeRequestHandler,
  type PopupRootEmits,
  type PopupRootExpose,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootProps,
  type PopupRootSlotProps,
} from './popup.js'

const parts = createPopupComponents({
  scope: 'drawer',
  role: 'dialog',
  modal: true,
  triggerMode: 'click',
  closeOnInteractOutside: true,
  directional: true,
  defaultSide: 'bottom',
  inlinePresentation: createInlinePresentation,
  create: (options: PopupFactoryOptions): DrawerConnection => createDrawer(options as DrawerOptions),
})

type DrawerEmits = PopupRootEmits
type Props = DrawerRootProps & PublicProps & EmitsToProps<DrawerEmits>
type Instance = InstanceType<DefineSetupFnComponent<DrawerRootProps, DrawerEmits, SlotsType<{ default: (state: DrawerRootSlotProps) => VNodeChild }>>>
export const DrawerRoot: new (props: Props) => Omit<Instance, '$props'> & { readonly $props: Props } & PopupRootExpose = parts.Root as unknown as new (props: Props) => Omit<Instance, '$props'> & { readonly $props: Props } & PopupRootExpose
export const DrawerTrigger = parts.Trigger
export const DrawerPortal = parts.Portal
export const DrawerOverlay = parts.Overlay
export const DrawerContent = parts.Content
export const DrawerHandle = /* @__PURE__ */ createHandlePart('SectileDrawerHandle', (part) => parts.useRoot(part))
export const DrawerTitle = parts.Title
export const DrawerDescription = parts.Description
export const DrawerClose = parts.Close

export type DrawerOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type DrawerOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export type DrawerRootProps = Omit<PopupRootProps,
  keyof PositionOptions | 'position' | 'anchor' | 'whenAnchorHidden' | 'open' | 'defaultOpen' | 'unmountOnExit'> & {
  readonly side?: DrawerSide
  readonly swipeToDismiss?: boolean
  readonly swipeThreshold?: number
  readonly swipeVelocityThreshold?: number
} & (
  | { readonly inline?: false; readonly open?: boolean; readonly defaultOpen?: boolean; readonly unmountOnExit?: boolean }
  | { readonly inline: true; readonly open?: false; readonly defaultOpen?: false; readonly unmountOnExit: false }
)
export type DrawerRootSlotProps = PopupRootSlotProps & { readonly inline: boolean }
export type DrawerPartProps = PopupPartProps
export type DrawerPortalProps = PopupPortalProps
export type { DrawerSide }
