import { Popover, PopoverContent, SharedPopover, SharedTooltip, Tooltip } from '@sectile/opus'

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
