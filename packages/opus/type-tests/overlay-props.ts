import {
  AlertDialog, DateField, Dialog, DialogContent, Drawer, MenuButton, Popover, PopoverContent, Select, SharedPopover, SharedTooltip, Sheet, Tooltip,
} from '@sectile/opus'

/** Props of an exported component: the panels take them as constructor arguments, the rest declare `$props`. */
type Props<Component> = Component extends new () => { $props: infer P } ? P : Component extends new (props: infer P) => unknown ? P : never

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
