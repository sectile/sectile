import { createText, createTextController, createTextState, writeClipboardText, type ClipboardWriteOptions, type ClipboardWriteErrorCode, type TextEvent } from '@sectile/dom/text'
import type { Result } from '@sectile/core/result'
import { writeClipboardText as rootWriteClipboardText } from '@sectile/dom'
const rootClipboardWrite: typeof writeClipboardText = rootWriteClipboardText; void rootClipboardWrite
const clipboardOptions: ClipboardWriteOptions = { document, text: 'Delivery address' }
const copied: Promise<Result<void, ClipboardWriteErrorCode>> = writeClipboardText(clipboardOptions); void copied
// @ts-expect-error The operation requires the caller's document, not a global clipboard.
writeClipboardText({ text: 'Address' })
// @ts-expect-error Clipboard text is supplied, never implicitly serialized.
writeClipboardText({ document, text: 150 })
// @ts-expect-error Native clipboard writes cannot be cancelled after invocation.
writeClipboardText({ document, text: 'Address', signal: new AbortController().signal })
import { createColorPicker, getColorPickerPartProjection, type ColorPickerController, type ColorPickerPart, type ColorPickerPartProjection } from '@sectile/dom/color-picker'
declare const colorController: ColorPickerController
const colorInput: ColorPickerPartProjection = getColorPickerPartProjection(colorController, 'text-input')
const colorText: string | undefined = colorInput.value
void colorText
const colorConnection = createColorPicker({ root: document.createElement('div') })
colorConnection.setPartAttributes(document.createElement('div'), 'area')
colorConnection.setPartAttributes(document.createElement('input'), 'area-saturation')
colorConnection.setPartAttributes(document.createElement('input'), { format: 'oklch', coordinate: 'chroma', control: 'slider' })
// @ts-expect-error Only an input has a value that a person can change.
colorConnection.setPartAttributes(document.createElement('div'), 'area-saturation')
// @ts-expect-error A channel is one of the four that a color has.
colorConnection.setPartAttributes(document.createElement('input'), { channel: 'hue' })
colorConnection.disconnect()
// @ts-expect-error The parts are a closed semantic domain.
const unknownColorPart: ColorPickerPart = 'anything'
void unknownColorPart
// @ts-expect-error Projected attributes are readonly caller facts.
colorInput.value = '#000000'
import { createTagsInput, type TagsInputAnnounceHandler, type TagsInputRemoveLabelResolver } from '@sectile/dom/tags-input'
const removeTag: TagsInputRemoveLabelResolver = (value, index) => index ? undefined : `Remove ${value}`
const announceTags: TagsInputAnnounceHandler = ({ added, removed, skipped }) => { const texts: readonly string[] = [...added, ...removed, ...skipped]; void texts }
createTagsInput({ root: document.createElement('div'), input: document.createElement('input'), removeLabel: removeTag, onAnnounce: announceTags }).disconnect()
// @ts-expect-error Accessible names are text, not numeric values.
const invalidTagLabel: TagsInputRemoveLabelResolver = () => 1
void invalidTagLabel
import { createEditable, type EditableConfiguration } from '@sectile/dom/editable'

declare const element: HTMLInputElement
declare const preview: HTMLElement
const editable = createEditable({ root: preview, preview, input: element, defaultValue: 'Text' })
const configuration: EditableConfiguration = { policies: { allowEmpty: false }, submitOnBlur: true }
const configured = editable.configure(configuration)
if (configured.ok) { const draft: string = configured.value.state.draft; void draft }
editable.configure(configuration, { value: 'New value' })
// @ts-expect-error The values of the owner come beside the configuration, not inside it.
editable.configure({ ...configuration, value: 'New value' })
// @ts-expect-error A configuration stays as the owner gave it.
configuration.submitOnBlur = false

const connection = createText({ element, onTransition: ({ event }) => { const told: TextEvent = event; void told } })
const select: TextEvent = { type: 'select', selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 } }
const selectionSent: boolean = connection.send(select)
void selectionSent
// @ts-expect-error A selection needs both of its offsets.
const missingSelection: TextEvent = { type: 'select' }
void missingSelection
const replace: TextEvent = {
  type: 'replace',
  text: '한',
  startCodeUnitOffset: 0,
  endCodeUnitOffset: 0,
  selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 },
}
const sent: boolean = connection.send(replace)
const handled: boolean = connection.handleEvent(replace)
void sent
void handled
// @ts-expect-error A browser event is read from the element, not sent.
connection.handleEvent({ type: 'input', inputType: 'insertText', text: '한' })
connection.configure({ readOnly: true }, { value: createTextState('next', element, connection.getSnapshot().state) })
// @ts-expect-error The browser writes what a key types, so the field takes no key.
createTextController().value.handleKeyboardInput({ key: 'a' })
