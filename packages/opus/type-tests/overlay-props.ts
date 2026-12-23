import {
  AlertDialog, CascadeSelect, Combobox, CommandPalette, ContextMenu, DateField, DateRangeField, DateTimeField, Dialog, DialogContent, Drawer, Lightbox, MenuButton,
  Popover, PopoverContent, Select, SharedPopover, SharedTooltip, Sheet, TimeField, TimeRangeField, Tooltip, TreeSelect,
} from '@sectile/opus'

/** Props of an exported component: the panels take them as constructor arguments, the rest declare `$props`. */
type Props<Component> = Component extends new () => { $props: infer P } ? P : Component extends new (props: infer P) => unknown ? P
  : Component extends (props: infer P, ...rest: never[]) => unknown ? P : never

const popover: Props<typeof Popover> = { showClose: true, closeLabel: 'Close', closeOnEscape: false, closeOnInteractOutside: false, portal: false }
const content: Props<typeof PopoverContent> = { showClose: true, closeLabel: 'Close' }
const tooltip: Props<typeof Tooltip> = { text: 'Note', portal: false }
const sharedPopover: Props<typeof SharedPopover> = { label: 'Note', portal: false }
const sharedTooltip: Props<typeof SharedTooltip> = { portal: false }
void popover
void content
void tooltip
void sharedPopover
void sharedTooltip

// @ts-expect-error the close button is `showClose`
const closeButton: Props<typeof PopoverContent> = { closeButton: true }
// @ts-expect-error dismissal is set by `closeOnEscape` and `closeOnInteractOutside`
const dismissible: Props<typeof Popover> = { dismissible: true }
void closeButton
void dismissible

// The panels that a person can always close share one option.
const closable: [Props<typeof Dialog>, Props<typeof Drawer>, Props<typeof Sheet>] = [
  { showClose: false, closeLabel: 'Close' }, { showClose: false, closeLabel: 'Close' }, { showClose: false, closeLabel: 'Close' },
]
void closable

// @ts-expect-error a panel opens through its trigger or a `useOverlay` controller
const openDialog: Props<typeof Dialog> = { open: true }
// @ts-expect-error a controller's `open` reports the state
const listeningPopover: Props<typeof Popover> = { 'onUpdate:open': () => {} }
// @ts-expect-error a drawer is always an overlay
const inlineDrawer: Props<typeof Drawer> = { inline: true }
void openDialog
void inlineDrawer
void listeningPopover

// @ts-expect-error an alert dialog closes with its own actions
const alert: Props<typeof AlertDialog> = { showClose: true }
// @ts-expect-error a shared popover is never modal
const shared: Props<typeof SharedPopover> = { label: 'Note', showClose: true }
// @ts-expect-error choosing an item closes a select
const select: Pick<Props<typeof Select>, 'showClose'> = {}
// @ts-expect-error choosing an item closes a menu
const menu: Pick<Props<typeof MenuButton>, 'showClose'> = {}
// @ts-expect-error choosing a date closes a picker
const picker: Pick<Props<typeof DateField>, 'showClose'> = {}
// @ts-expect-error cancel `openChangeRequest` to keep a dialog open
const disabled: Props<typeof DialogContent> = { closeDisabled: true }
void alert
void shared
void select
void menu
void picker
void disabled

// The lightbox and the command palette take the options of the dialog they show, which is always modal.
type LightboxProps = Props<typeof Lightbox>
/** Only the declared props: vue-tsc also accepts any attribute on a generic component. */
type Declared<P> = P extends unknown ? { [Key in keyof P as string extends Key ? never : Key]: P[Key] } : never
type PaletteProps = Declared<Parameters<typeof CommandPalette>[0]>
const lightbox: LightboxProps = {
  items: [], title: 'Garden', showClose: false, closeLabel: 'Close', closeOnEscape: false, closeOnInteractOutside: false, unmountOnExit: true,
  onOpenChangeRequest: details => { details.cancel() }, onAfterClose: () => {},
}
const palettes: PaletteProps[] = [
  { groups: [], title: 'Commands', open: true, closeOnEscape: false, closeOnInteractOutside: false, unmountOnExit: true, shortcut: false,
    onOpenChangeRequest: details => { details.cancel() }, onAfterClose: () => {} },
  { groups: [], inline: true, label: 'Commands' },
]
void lightbox
void palettes

// @ts-expect-error the heading of a lightbox is `title`
const lightboxLabel: LightboxProps = { items: [], label: 'Garden' }
// @ts-expect-error the close control is named by `closeLabel`
const lightboxLabels: LightboxProps = { items: [], labels: { close: 'Close' } }
// @ts-expect-error a lightbox is always modal
const lightboxModal: LightboxProps = { items: [], modal: false }
// @ts-expect-error a modal panel keeps the focus
const lightboxFocus: LightboxProps = { items: [], closeOnFocusLeave: true }
// @ts-expect-error the palette is a dialog unless `inline` is set
const paletteMode: PaletteProps = { groups: [], mode: 'dialog' }
// @ts-expect-error a palette dialog is always modal
const paletteModal: PaletteProps = { groups: [], modal: false }
// @ts-expect-error a modal panel keeps the focus
const paletteFocus: PaletteProps = { groups: [], closeOnFocusLeave: true }
// @ts-expect-error an inline palette has nothing to open
const inlineOpen: PaletteProps = { groups: [], inline: true, open: true }
// @ts-expect-error an inline palette has nothing to close
const inlineEscape: PaletteProps = { groups: [], inline: true, closeOnEscape: false }
// @ts-expect-error an inline palette has no dialog title
const inlineTitle: PaletteProps = { groups: [], inline: true, title: 'Commands' }
void lightboxLabel
void lightboxLabels
void lightboxModal
void lightboxFocus
void paletteMode
void paletteModal
void paletteFocus
void inlineOpen
void inlineEscape
void inlineTitle

// These become a sheet on a narrow screen.
const sheets: [
  Props<typeof Dialog>, Props<typeof Popover>, Pick<Props<typeof MenuButton>, 'sheet'>, Pick<Props<typeof ContextMenu>, 'sheet'>, Pick<Props<typeof DateField>, 'sheet'>,
  Pick<Props<typeof DateRangeField>, 'sheet'>, Pick<Props<typeof DateTimeField>, 'sheet'>, Pick<Props<typeof TimeField>, 'sheet'>, Pick<Props<typeof TimeRangeField>, 'sheet'>,
  Pick<Props<typeof CascadeSelect>, 'sheet'>, Pick<Props<typeof Select>, 'sheet'>,
] = [
  { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true }, { sheet: true },
]
void sheets
// A popover whose mode is chosen while it runs.
const chosenMode: Props<typeof Popover> = { mode: 'click' as 'click' | 'hover', title: 'Note' }
void chosenMode

// @ts-expect-error a resting pointer never opens a sheet
const hoverSheet: Props<typeof Popover> = { mode: 'hover', sheet: true }
// @ts-expect-error a shared popover stays at its trigger
const sharedSheet: Props<typeof SharedPopover> = { label: 'Note', sheet: true }
// @ts-expect-error a tooltip stays at its trigger
const tooltipSheet: Props<typeof Tooltip> = { text: 'Note', sheet: true }
// @ts-expect-error an alert dialog keeps its shape
const alertSheet: Props<typeof AlertDialog> = { sheet: true }
// @ts-expect-error a lightbox fills the screen
const lightboxSheet: LightboxProps = { items: [], sheet: true }
// @ts-expect-error a combobox keeps its input in view
const comboboxSheet: Pick<Declared<Props<typeof Combobox>>, 'sheet'> = {}
// @ts-expect-error a tree select keeps its input in view
const treeSelectSheet: Pick<Declared<Props<typeof TreeSelect>>, 'sheet'> = {}
void hoverSheet
void sharedSheet
void tooltipSheet
void alertSheet
void lightboxSheet
void comboboxSheet
void treeSelectSheet
