import type { DialogRootProps, DialogRootSlotProps } from '@sectile/vue/dialog'
const externalDescription: DialogRootProps = { describedBy: 'help' }
// @ts-expect-error Description association is an ID; without one the mounted Description is referenced.
const removedDescription: DialogRootProps = { describedBy: null }
// @ts-expect-error Description association is an ID.
const invalidDescription: DialogRootProps = { describedBy: false }
void [externalDescription, removedDescription, invalidDescription]
import type { AlertDialogRootSlotProps } from '@sectile/vue/alert-dialog'
import type { DrawerRootSlotProps } from '@sectile/vue/drawer'
import type { DrawerRootProps } from '@sectile/vue/drawer'
import { DrawerRoot } from '@sectile/vue/drawer'
const inlineDrawer: DrawerRootProps = { inline: true, unmountOnExit: false }
const overlayDrawer: DrawerRootProps = { open: true }
declare const drawerSlot: DrawerRootSlotProps
const placement: boolean = drawerSlot.inline
// @ts-expect-error Inline retains one closed navigation subtree.
const openInlineDrawer: DrawerRootProps = { inline: true, open: true, unmountOnExit: false }
// @ts-expect-error Inline must explicitly retain its content.
const unmountedInlineDrawer: DrawerRootProps = { inline: true }
void [inlineDrawer, overlayDrawer, placement, openInlineDrawer, unmountedInlineDrawer]
declare const drawerInstance: InstanceType<typeof DrawerRoot>
drawerInstance.requestClose(); drawerInstance.$emit('update:open', false)
declare const openChangeRequest: import('@sectile/vue/drawer').PopupOpenChangeRequestDetails
drawerInstance.$emit('openChangeRequest', openChangeRequest)
// @ts-expect-error A request is one details record, not a bare cause.
drawerInstance.$emit('openChangeRequest', 'swipe')
// @ts-expect-error The outside-press event was replaced by the open-change request.
const removedDialogExclusions: DrawerRootProps = { interactOutsideExclusions: [] }; void removedDialogExclusions
const actualInlineProps: typeof drawerInstance.$props = inlineDrawer
// @ts-expect-error The actual component preserves inline's closed-state contract.
const actualOpenInlineProps: typeof drawerInstance.$props = { inline: true, open: true, unmountOnExit: false }
void [actualInlineProps, actualOpenInlineProps]
import type { PopoverRootSlotProps, PopoverRootExpose } from '@sectile/vue/popover'
import { PopoverRoot, type PopoverRootProps } from '@sectile/vue/popover'
declare const popoverRootInstance: InstanceType<typeof PopoverRoot>
const positionAnchor = document.createElement('button')
popoverRootInstance.$emit('anchorPositioned', positionAnchor)
// @ts-expect-error The position event carries the committed element identity.
popoverRootInstance.$emit('anchorPositioned', '#anchor')
import type { SelectRootProps } from '@sectile/vue/select'
import type { ComboboxRootProps } from '@sectile/vue/combobox'
import type { CascadeSelectRootProps } from '@sectile/vue/cascade-select'
import type { MenuButtonRootProps } from '@sectile/vue/menu-button'
import type { DatePickerRootProps } from '@sectile/vue/temporal/date-picker'
const independentPosition = { side: 'bottom', flip: false, shift: true } as const satisfies PopoverRootProps & TooltipRootProps
const selectPosition: SelectRootProps = { items: ['a'], ...independentPosition }
const comboboxPosition: ComboboxRootProps = { items: [{ id: 'a', label: 'Alpha' }], ...independentPosition }
const cascadePosition: CascadeSelectRootProps = { nodes: [{ id: 'a', parentID: null }], ...independentPosition }
const menuPosition: MenuButtonRootProps = { items: [{ id: 'a', parentID: null }], ...independentPosition }
const pickerPosition: DatePickerRootProps = { ...independentPosition }
// @ts-expect-error Per-policy overrides remain booleans through public Vue declarations.
const invalidFlip: PopoverRootProps = { flip: 'never' }
// @ts-expect-error Drawer presentation does not own anchored collision policy.
const positionedDrawer: DrawerRootProps = { flip: false }
// @ts-expect-error A dialog is not placed against an element.
const anchoredDialog: DialogRootProps = { side: 'top' }
// @ts-expect-error A dialog has no anchor.
const anchorDialog: DialogRootProps = { anchor: null }
// @ts-expect-error An alert dialog is not placed against an element.
const anchoredAlert: import('@sectile/vue/alert-dialog').AlertDialogRootProps = { sideOffset: 4 }
// @ts-expect-error An alert dialog is always modal.
const modelessAlert: import('@sectile/vue/alert-dialog').AlertDialogRootProps = { modal: false }
// @ts-expect-error Focus cannot leave an alert dialog.
const alertFocusLeave: import('@sectile/vue/alert-dialog').AlertDialogRootProps = { closeOnFocusLeave: true }
void alertFocusLeave
declare const dialogRoot: InstanceType<typeof import('@sectile/vue/dialog').DialogRoot>
// @ts-expect-error The component props carry no anchored option either.
const anchoredDialogProps: typeof dialogRoot.$props = { align: 'start' }
void [selectPosition, comboboxPosition, cascadePosition, menuPosition, pickerPosition, invalidFlip, positionedDrawer]
void [anchoredDialog, anchorDialog, anchoredAlert, modelessAlert, anchoredDialogProps]
import { DatePickerContent, type DatePickerContentSlotProps, type DateValue } from '@sectile/vue/temporal/date-picker'
import type { DateRangePickerContentSlotProps, DateRange } from '@sectile/vue/temporal/date-range-picker'
import type { DateTimePickerContentSlotProps, DateTimeValue } from '@sectile/vue/temporal/date-time-picker'
import type { DateTimeRangePickerContentSlotProps, DateTimeRange } from '@sectile/vue/temporal/date-time-range-picker'
import type { MonthPickerContentSlotProps } from '@sectile/vue/temporal/month-picker'
import type { MonthRangePickerContentSlotProps } from '@sectile/vue/temporal/month-range-picker'
import type { YearPickerContentSlotProps } from '@sectile/vue/temporal/year-picker'
import { YearRangePickerContent, type YearRangePickerContentSlotProps } from '@sectile/vue/temporal/year-range-picker'
declare const pickerSlots: readonly [DatePickerContentSlotProps, DateRangePickerContentSlotProps, DateTimePickerContentSlotProps, DateTimeRangePickerContentSlotProps,
  MonthPickerContentSlotProps, MonthRangePickerContentSlotProps, YearPickerContentSlotProps, YearRangePickerContentSlotProps]
const pickerValues: readonly [DateValue | null, DateRange | null, DateTimeValue | null, DateTimeRange | null,
  DateValue | null, DateRange | null, DateValue | null, DateRange | null] =
  [pickerSlots[0].value, pickerSlots[1].value, pickerSlots[2].value, pickerSlots[3].value, pickerSlots[4].value, pickerSlots[5].value, pickerSlots[6].value, pickerSlots[7].value]
declare const actualDateContent: Parameters<NonNullable<InstanceType<typeof DatePickerContent>['$slots']['default']>>[0]
declare const actualYearRangeContent: Parameters<NonNullable<InstanceType<typeof YearRangePickerContent>['$slots']['default']>>[0]
const dateContent: DatePickerContentSlotProps = actualDateContent
const yearRangeContent: YearRangePickerContentSlotProps = actualYearRangeContent
const rangeAnchors: readonly (DateValue | null)[] = [
  pickerSlots[1].rangeAnchor, pickerSlots[3].rangeAnchor, pickerSlots[5].rangeAnchor, actualYearRangeContent.rangeAnchor,
]
void [pickerValues, dateContent, yearRangeContent, rangeAnchors]
import { TooltipRoot, type TooltipRootExpose, type TooltipRootProps } from '@sectile/vue/tooltip'
declare const tooltipRootInstance: InstanceType<typeof TooltipRoot>
const tooltipRootExpose: TooltipRootExpose = tooltipRootInstance
tooltipRootExpose.requestClose()
tooltipRootInstance.$emit('afterClose'); tooltipRootInstance.$emit('openChangeRequest', openChangeRequest)
tooltipRootInstance.$emit('anchorPositioned', positionAnchor)
// @ts-expect-error Tooltip does not offer modal behavior.
const modalTooltip: typeof tooltipRootInstance.$props = { modal: true }
void modalTooltip
declare const forwardedTooltipProps: { readonly [K in keyof TooltipRootProps]: TooltipRootProps[K] | undefined }
const actualTooltipProps: typeof tooltipRootInstance.$props = forwardedTooltipProps
void actualTooltipProps
import { provideFormBoundary } from '@sectile/vue/form-boundary'
declare const rootExpose: PopoverRootExpose
rootExpose.requestClose(); provideFormBoundary()
// @ts-expect-error Closure delegates to its mounted owner; it accepts no forged open state.
rootExpose.requestClose(true)
import type { TooltipRootSlotProps } from '@sectile/vue/tooltip'
import { computed, defineComponent, h, shallowRef } from 'vue'
import { HostPortal, provideHostPortal, provideHostLayer, useHostLayer, provideHostActive, useHostActive, provideHostPopup, useHostPopup, type HostPopupBinding, type HostPortalProps, type HostProviderProps } from '@sectile/vue/host-provider'
const activeHost = useHostActive(); provideHostActive(activeHost)
import { provideHostLayerParent, useHostLayerParent, type HostLayerParent } from '@sectile/vue/host-provider'
provideHostLayerParent({ active: activeHost, open: computed(() => true), element: shallowRef<HTMLElement>(),
  presentation: shallowRef<import('@sectile/dom/dialog').DOMLayerPresentationSnapshot>() })
const logicalParent: HostLayerParent | undefined = useHostLayerParent()
if (logicalParent) {
  const eligible: boolean = logicalParent.available.value; void eligible
  // @ts-expect-error Logical descendants borrow availability; they do not own it.
  logicalParent.available.value = true
  // @ts-expect-error Logical descendants cannot replace their ancestor's native element.
  logicalParent.element.value = undefined
}
const cachedProvider: HostProviderProps = { active: () => true }; void cachedProvider
import type { LayerHostConnection } from '@sectile/dom/layer-host'
declare const host: LayerHostConnection
const popupBinding: HostPopupBinding = {
  attach(requestClose) { requestClose() }, onOpenChangeRequest(details) { const cause: import('@sectile/dom/dialog').LayerCloseReason | undefined = details.reason; void cause; details.cancel() },
  onOpenChange(open) { const accepted: boolean = open; void accepted }, onAfterClose() {}, detach() {},
  onActiveChange(active) { const nativeAvailable: boolean = active; void nativeAvailable },
}
provideHostPopup(popupBinding)
const claimedPopup: HostPopupBinding | undefined = useHostPopup(); void claimedPopup
// @ts-expect-error Accepted state is a boolean, not a close cause.
popupBinding.onOpenChange('escape')
const provider: HostProviderProps = { layerHost: computed(() => host) }
const unavailable: HostProviderProps = { layerHost: null }
provideHostLayer(computed(() => host))
const layer: import('vue').ComputedRef<LayerHostConnection | null | undefined> = useHostLayer()
// @ts-expect-error A portal selector is not document layer admission.
const invalid: HostProviderProps = { layerHost: '#portal' }
void [provider, unavailable, layer, invalid]
const portal: HostPortalProps = { to: '#overlays', disabled: false, defer: true }
provideHostPortal(defineComponent({ setup: (_, { slots }) => () => h('div', slots['default']?.()) }))
h(HostPortal, portal)
// @ts-expect-error A portal target must be a selector or native element.
const invalidPortal: HostPortalProps = { to: 1 }
void invalidPortal

declare const slots: readonly [DialogRootSlotProps, AlertDialogRootSlotProps, DrawerRootSlotProps, PopoverRootSlotProps, TooltipRootSlotProps]
for (const slot of [...slots, ...pickerSlots]) {
  const phase: 'active' | 'exiting' | 'closed' | undefined = slot.presentation?.phase
  const order: number | null | undefined = slot.presentation?.order
  // @ts-expect-error Committed generation snapshots are immutable.
  if (slot.presentation) slot.presentation.order = 0
  void [phase, order]
}
import type { MenuRootSlotProps, MenuItemSlotProps } from '@sectile/vue/menu'
declare const menuSlot: MenuRootSlotProps, menuItemSlot: MenuItemSlotProps
const menuModel: import('@sectile/core/menu').MenuModel<string> = menuSlot.model
const menuLayer: import('@sectile/dom/dialog').DOMLayerPresentationSnapshot | undefined = menuSlot.presentation
const menuBranch: boolean = menuItemSlot.branch
void [menuModel, menuLayer, menuBranch]
type RootProps<Root extends abstract new (...args: never) => { $props: object }> = InstanceType<Root>['$props']
const popupRequests: readonly [
  RootProps<typeof import('@sectile/vue/menu-button').MenuButtonRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/context-menu').ContextMenuRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/select').SelectRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/cascade-select').CascadeSelectRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/combobox').ComboboxRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/tree-select').TreeSelectRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/temporal/date-picker').DatePickerRoot>['onOpenChangeRequest'],
  RootProps<typeof import('@sectile/vue/temporal/time-picker').TimePickerRoot>['onOpenChangeRequest'],
] = [
  (details) => { if (details.reason === 'select') details.cancel() }, (details) => { if (!details.open) details.cancel() },
  (details) => { if (details.reason === 'select') details.cancel() }, (details) => { if (!details.open) details.cancel() },
  (details) => { if (details.reason === 'select') details.cancel() }, (details) => { if (!details.open) details.cancel() },
  (details) => { if (details.reason === 'select') details.cancel() }, (details) => { if (!details.open) details.cancel() },
]
declare const menuButton: InstanceType<typeof import('@sectile/vue/menu-button').MenuButtonRoot>
declare const contextMenu: InstanceType<typeof import('@sectile/vue/context-menu').ContextMenuRoot>
menuButton.requestClose('escape')
contextMenu.requestClose()
const openedAt: boolean = contextMenu.openAt({})
// @ts-expect-error Only a context menu opens at a point.
void menuButton.openAt
// @ts-expect-error An inline menu has no popup of its own to open or close.
const inlineMenuRequest: RootProps<typeof import('@sectile/vue/menu').MenuRoot>['onOpenChangeRequest'] = undefined
declare const combobox: InstanceType<typeof import('@sectile/vue/combobox').ComboboxRoot>
declare const treeSelect: InstanceType<typeof import('@sectile/vue/tree-select').TreeSelectRoot>
combobox.requestClose('escape')
treeSelect.requestClose()
declare const monthPicker: InstanceType<typeof import('@sectile/vue/temporal/month-picker').MonthPickerRoot>
monthPicker.requestClose('escape')
// @ts-expect-error A calendar in the page has no popup of its own to open or close.
const calendarRequest: RootProps<typeof import('@sectile/vue/temporal/range-calendar').RangeCalendarRoot>['onOpenChangeRequest'] = undefined
// @ts-expect-error A time picker is never modal.
const modalTimePicker: import('@sectile/vue/temporal/time-picker').TimePickerRootProps = { modal: true }
void [popupRequests, inlineMenuRequest, openedAt, calendarRequest, modalTimePicker]
import { MenuButtonPortal, type MenuButtonRootSlotProps } from '@sectile/vue/menu-button'
import { ContextMenuPortal, type ContextMenuRootSlotProps } from '@sectile/vue/context-menu'
import { CascadeSelectPortal, type CascadeSelectRootSlotProps } from '@sectile/vue/cascade-select'
import type { SelectRootSlotProps } from '@sectile/vue/select'
import type { DatePickerRootSlotProps } from '@sectile/vue/temporal/date-picker'
import type { TimePickerRootSlotProps } from '@sectile/vue/temporal/time-picker'
for (const part of [MenuButtonPortal, ContextMenuPortal, CascadeSelectPortal]) h(part, portal)
const switchingRoots: readonly [
  RootProps<typeof import('@sectile/vue/popover').PopoverRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/dialog').DialogRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/menu-button').MenuButtonRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/context-menu').ContextMenuRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/select').SelectRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/cascade-select').CascadeSelectRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/temporal/date-picker').DatePickerRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/temporal/month-range-picker').MonthRangePickerRoot>['sheet'],
  RootProps<typeof import('@sectile/vue/temporal/time-picker').TimePickerRoot>['sheet'],
] = [true, false, true, false, true, false, true, false, undefined]
declare const switchingSlots: readonly [
  PopoverRootSlotProps, DialogRootSlotProps, MenuButtonRootSlotProps, ContextMenuRootSlotProps,
  SelectRootSlotProps, CascadeSelectRootSlotProps, DatePickerRootSlotProps, TimePickerRootSlotProps,
]
for (const slot of switchingSlots) {
  const presented: boolean = slot.sheet
  void presented
}
// @ts-expect-error The value is boolean; what decides it belongs to the caller.
const conditionalSheet: PopoverRootProps = { sheet: 'below-md' }
// @ts-expect-error An alert dialog stays in the middle of the viewport.
const alertSheet: import('@sectile/vue/alert-dialog').AlertDialogRootProps = { sheet: true }
// @ts-expect-error A drawer is always at an edge.
const drawerSheet: DrawerRootProps = { sheet: true }
// @ts-expect-error A tooltip never becomes a sheet.
const tooltipSheet: TooltipRootProps = { sheet: true }
// @ts-expect-error The input of a combobox stays beside its list.
const comboboxSheet: ComboboxRootProps = { items: [], sheet: true }
// @ts-expect-error The input of a tree select stays beside its tree.
const treeSelectSheet: import('@sectile/vue/tree-select').TreeSelectRootProps = { nodes: [], sheet: true }
// @ts-expect-error A menu in the page has no popup.
const menuSheet: import('@sectile/vue/menu').MenuRootProps = { items: [], sheet: true }
// @ts-expect-error A navigation menu has no popup of its own.
const navigationSheet: import('@sectile/vue/navigation-menu').NavigationMenuRootProps = { items: [], sheet: true }
// @ts-expect-error The slot of a tooltip has no sheet.
void (tooltipSlotForSheet.sheet)
declare const tooltipSlotForSheet: TooltipRootSlotProps
void [switchingRoots, conditionalSheet, alertSheet, drawerSheet, tooltipSheet, comboboxSheet, treeSelectSheet, menuSheet, navigationSheet]
