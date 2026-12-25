// One overlay family per page load, alone or inside a dialog, for the recorded-style scenario.
import {
  AlertDialog as UIAlertDialog, AlertDialogContent as UIAlertDialogContent, AlertDialogDescription as UIAlertDialogDescription,
  AlertDialogOverlay as UIAlertDialogOverlay, AlertDialogPortal as UIAlertDialogPortal, AlertDialogTitle as UIAlertDialogTitle,
  AlertDialogTrigger as UIAlertDialogTrigger, CascadeSelect as UICascadeSelect, Combobox as UICombobox,
  CommandPalette as UICommandPalette, ContextMenu as UIContextMenu, ContextMenuContent as UIContextMenuContent,
  ContextMenuTrigger as UIContextMenuTrigger, DateField as UIDateField, DateRangeField as UIDateRangeField, Dialog as UIDialog,
  Drawer as UIDrawer, Lightbox as UILightbox, MenuButton as UIMenuButton, Popover as UIPopover, Select as UISelect,
  SharedPopover as UISharedPopover, SharedTooltip as UISharedTooltip, Sheet as UISheet, TimeField as UITimeField,
  Tooltip as UITooltip, TooltipArrow as UITooltipArrow, TooltipContent as UITooltipContent, TooltipTrigger as UITooltipTrigger,
  Toast as UIToast, ToastProvider as UIToastProvider, ToastTitle as UIToastTitle, ToastViewport as UIToastViewport,
  TreeSelect as UITreeSelect, AppProvider as UIAppProvider, DateTimeField as UIDateTimeField, DateTimeRangeField as UIDateTimeRangeField, TimeRangeField as UITimeRangeField,
  DialogContent as UIDialogContent, DialogOverlay as UIDialogOverlay, DialogPortal as UIDialogPortal, DialogTitle as UIDialogTitle, DialogTrigger as UIDialogTrigger,
  PopoverArrow as UIPopoverArrow, PopoverContent as UIPopoverContent, PopoverPortal as UIPopoverPortal, PopoverTitle as UIPopoverTitle, PopoverTrigger as UIPopoverTrigger,
  MenuButtonContent as UIMenuButtonContent, MenuButtonTrigger as UIMenuButtonTrigger, MenuItem as UIMenuItem, useOverlay,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, reactive } from 'vue'

const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
const nodes = [{ id: 'a', label: 'Alpha', parentID: null }, { id: 'b', label: 'Beta', parentID: 'a' }]
const branches = [{ id: 'first', parentID: null, label: 'First' }, { id: 'more', parentID: null, label: 'More' }, { id: 'inner', parentID: 'more', label: 'Inner' }]
const commands = [{ id: 'first', parentID: null, label: 'First' }, { id: 'second', parentID: null, label: 'Second' }]
const image = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="480"%3E%3Crect width="640" height="480" fill="%23888"/%3E%3C/svg%3E'
const date = { year: 2026, month: 8, day: 22 }
const button = (label, bindings = {}) => h('button', { type: 'button', ...bindings }, label)

const families = {
  'dialog': () => h(UIDialog, { triggerLabel: 'Open', title: 'Dialog', description: 'Body' }, { body: () => 'Content' }),
  'alert-dialog': () => h(UIAlertDialog, null, { default: () => [
    h(UIAlertDialogTrigger, null, { default: () => 'Open' }),
    h(UIAlertDialogPortal, null, { default: () => [
      h(UIAlertDialogOverlay),
      h(UIAlertDialogContent, null, { default: () => [
        h(UIAlertDialogTitle, null, { default: () => 'Alert' }),
        h(UIAlertDialogDescription, null, { default: () => 'Body' }),
      ] }),
    ] }),
  ] }),
  'drawer': () => h(UIDrawer, { triggerLabel: 'Open', title: 'Drawer', side: 'right' }, { body: () => 'Content' }),
  'sheet': () => h(UISheet, { triggerLabel: 'Open', title: 'Sheet' }, { body: () => 'Content' }),
  'lightbox': () => h(UILightbox, { title: 'Lightbox', items: [{ id: 'one', kind: 'image', label: 'One', src: image, alt: 'One' }] }),
  'popover': () => h(UIPopover, { triggerLabel: 'Open', title: 'Popover' }, { body: () => 'Content' }),
  'shared-popover': () => h(UISharedPopover, { label: 'Shared' }, {
    default: ({ trigger }) => button('Open', trigger('a')), content: () => 'Content',
  }),
  'tooltip': () => h(UITooltip, null, { default: () => [
    h(UITooltipTrigger, { asChild: true }, { default: () => button('Open') }),
    h(UITooltipContent, null, { default: () => [h(UITooltipArrow), 'Hint'] }),
  ] }),
  'shared-tooltip': () => h(UISharedTooltip, null, {
    default: ({ trigger }) => button('Open', trigger('a')), content: () => 'Hint',
  }),
  'select': () => h(UISelect, { label: 'Select', options }),
  'cascade-select': () => h(UICascadeSelect, { label: 'Cascade', nodes, columnLabels: ['First', 'Second'] }),
  'combobox': () => h(UICombobox, { label: 'Combobox', options }),
  'tree-select': () => h(UITreeSelect, { label: 'Tree', nodes }),
  'menu-button': () => h(UIMenuButton, { triggerLabel: 'Open', items: commands }),
  'context-menu': () => h(UIContextMenu, { label: 'Context', items: commands }, { default: () => [
    h(UIContextMenuTrigger, { asChild: true }, { default: () => h('div', { tabindex: 0 }, 'Target') }),
    h(UIContextMenuContent),
  ] }),
  'date-picker': () => h(UIDateField, { label: 'Date', picker: true, defaultValue: date }),
  'date-range-picker': () => h(UIDateRangeField, { picker: true, defaultValue: { start: date, end: { ...date, day: 25 } } }),
  'time-picker': () => h(UITimeField, { label: 'Time', picker: true, defaultValue: { hour: 9, minute: 30, second: 0, millisecond: 0 } }),
  'command-palette': () => h(UICommandPalette, { label: 'Command', groups: [{ id: 'view', label: 'View', items: [{ id: 'zoom', label: 'Zoom' }] }] },
    { trigger: () => button('Open') }),
}

// The overlays that open from a resting pointer, far enough from the trigger that the pointer can stop on the way.
const hoverTooltip = props => () => h(UITooltip, { sideOffset: 60, ...props }, { default: () => [
  h(UITooltipTrigger, { asChild: true }, { default: () => button('Open') }), h(UITooltipContent, null, { default: () => 'Hint' }),
] })
const hoverPopover = props => () => h(UIPopover, { mode: 'hover', sideOffset: 60, triggerLabel: 'Open', title: 'Popover', ...props }, { body: () => 'Content' })
const hovers = {
  'tooltip': hoverTooltip(), 'tooltip-mounting': hoverTooltip({ unmountOnExit: true }),
  'popover': hoverPopover(), 'popover-mounting': hoverPopover({ unmountOnExit: true }),
  'shared-tooltip': () => h(UISharedTooltip, { sideOffset: 60 }, {
    default: ({ trigger }) => button('Open', trigger('a')), content: () => 'Hint',
  }),
}

const time = { hour: 9, minute: 30, second: 0, millisecond: 0 }
const field = () => h('input', { 'aria-label': 'Note' })
const composed = (Trigger, Content, content) => () => [h(Trigger, { asChild: true }, { default: () => button('Open') }), h(Content, null, { default: content })]
/** Every overlay that takes `sheet`, with its own parts and with composed ones. */
const sheets = {
  'dialog': props => h(UIDialog, { triggerLabel: 'Open', title: 'Dialog', movable: true, ...props }, { body: field }),
  'dialog-composed': props => h(UIDialog, props, { default: () => [
    h(UIDialogTrigger, { asChild: true }, { default: () => button('Open') }),
    h(UIDialogPortal, null, { default: () => [h(UIDialogOverlay), h(UIDialogContent, null, { default: () => [h(UIDialogTitle, null, { default: () => 'Dialog' }), field()] })] }),
  ] }),
  'popover': props => h(UIPopover, { triggerLabel: 'Open', title: 'Popover', ...props }, { body: field }),
  'popover-composed': props => h(UIPopover, props, { default: () => [
    h(UIPopoverTrigger, { asChild: true }, { default: () => button('Open') }),
    h(UIPopoverPortal, null, { default: () => h(UIPopoverContent, null, { default: () => [h(UIPopoverArrow), h(UIPopoverTitle, null, { default: () => 'Popover' }), field()] }) }),
  ] }),
  'date': props => h(UIDateField, { label: 'Date', picker: true, defaultValue: date, ...props }),
  'date-range': props => h(UIDateRangeField, { picker: true, defaultValue: { start: date, end: { ...date, day: 25 } }, ...props }),
  'date-time': props => h(UIDateTimeField, { label: 'Date and time', picker: true, defaultValue: { date, time }, ...props }),
  'date-time-range': props => h(UIDateTimeRangeField, { label: 'Stay', picker: true, defaultValue: { start: { date, time }, end: { date: { ...date, day: 25 }, time } }, ...props }),
  'time': props => h(UITimeField, { label: 'Time', picker: true, defaultValue: time, ...props }),
  'time-range': props => h(UITimeRangeField, { label: 'Hours', picker: true, precision: 'minute', defaultValue: { start: time, end: { ...time, hour: 18 } }, ...props }),
  'select': props => h(UISelect, { label: 'Select', options, ...props }),
  'cascade-select': props => h(UICascadeSelect, { label: 'Cascade', nodes, columnLabels: ['First', 'Second'], ...props }),
  'menu-button': props => h(UIMenuButton, { triggerLabel: 'Open', items: branches, ...props }),
  'menu-button-composed': props => h(UIMenuButton, { items: commands, ...props },
    { default: composed(UIMenuButtonTrigger, UIMenuButtonContent, () => commands.map(({ id, label }) => h(UIMenuItem, { value: id }, { default: () => label }))) }),
  'context-menu': props => h(UIContextMenu, { label: 'Context', items: commands, ...props }, { trigger: () => h('div', { tabindex: 0 }, 'Target') }),
}

const parameters = new URLSearchParams(location.search)
const family = families[parameters.get('family')] ?? hovers[parameters.get('hover')]
// Fixed trigger widths and room above keep the recorded size limits independent of the installed fonts.
const subject = () => h('div', { id: 'subject', style: 'inline-size: 320px; margin: 160px 40px;' }, [
  h('style', '#subject button, #subject [role="combobox"] { inline-size: 200px; }'), family(),
])

if (family !== undefined) {
  createApp({
    render: () => parameters.has('nested')
      ? h(UIDialog, { defaultOpen: true, title: 'Outer' }, { body: subject })
      : subject(),
  }).mount('#app')
}
// An overlay inside one that a controller opens and closes, which closes everything opened from it.
if (parameters.has('branch')) {
  createApp({
    setup() {
      const outer = useOverlay(), closed = [], inner = parameters.get('branch')
      const [Outer, bindings] = parameters.get('outer') === 'popover' ? [UIPopover, { triggerLabel: 'Outer' }] : [UIDialog, { showClose: false }]
      window.opusBranch = { outer, closed }
      return () => [
        button('Open', { id: 'open', onClick: () => { void outer.requestOpen() } }),
        h(Outer, { controller: outer, title: 'Outer', ...bindings, onAfterClose: () => { closed.push('outer') } }, {
          body: () => h('div', { id: 'subject', style: 'inline-size: 320px; margin: 40px;' }, [
            sheets[inner]?.({ sheet: false, onAfterClose: () => { closed.push('inner') } }) ?? families[inner](),
          ]),
        }),
      ]
    },
  }).mount('#app')
}
// A toast has no trigger and no content part, so it is no family of the record; its swipe has a scenario of its own.
if (parameters.has('toast')) {
  createApp({
    render: () => h(UIToastProvider, { defaultDurationMs: null, initialToasts: [{ id: 'saved', title: 'Saved to the shared folder' }] }, {
      default: ({ toasts }) => h(UIToastViewport, { label: 'Notifications' }, {
        default: () => toasts.map(item => h(UIToast, { key: item.id, value: item.id }, { default: () => h(UIToastTitle) })),
      }),
    }),
  }).mount('#app')
}
// The scenario changes `opusSheet` while the page is open: the overlay's props and the screens of two nested providers.
if (parameters.has('sheet')) {
  const state = window.opusSheet = reactive({ props: { sheet: true, ...JSON.parse(parameters.get('props') ?? '{}') }, outer: undefined, inner: undefined, copies: 1, shown: true })
  const overlay = () => h('div', { id: 'subject', style: `margin: 160px 40px; ${parameters.get('style') ?? ''}` },
    state.shown ? Array.from({ length: state.copies }, (_, key) => h('div', { key }, [sheets[parameters.get('sheet')](state.props)])) : [])
  createApp({
    render: () => h(UIAppProvider, { screens: state.outer }, { default: () => h(UIAppProvider, { screens: state.inner }, {
      default: () => parameters.has('nested') ? h(UIDialog, { defaultOpen: true, title: 'Outer' }, { body: overlay }) : overlay(),
    }) }),
  }).mount('#app')
}
window.opusOverlayFamilies = Object.keys(families)
window.opusSheetFamilies = Object.keys(sheets)
