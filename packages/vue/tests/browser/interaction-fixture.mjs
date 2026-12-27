// Browser-driven keyboard/IME witnesses. The runner supplies native input.
import { Fragment, Teleport, TransitionGroup, createApp, h, nextTick, ref, shallowRef } from 'vue'
import { DialogRoot, DialogTrigger, DialogContent, DialogClose, DialogPortal } from '@sectile/vue/dialog'
import { DrawerRoot, DrawerTrigger, DrawerContent, DrawerPortal } from '@sectile/vue/drawer'
import { TextField } from '@sectile/vue/text'
import { CascadeSelectRoot, CascadeSelectTrigger, CascadeSelectContent, CascadeSelectColumn, CascadeSelectItem } from '@sectile/vue/cascade-select'
import { ComboboxRoot, ComboboxInput, ComboboxContent, ComboboxItem } from '@sectile/vue/combobox'
import { SelectRoot, SelectTrigger, SelectContent, SelectItem, SelectViewport } from '@sectile/vue/select'
import { ContextMenuRoot, ContextMenuTrigger, ContextMenuContent, ContextMenuList, ContextMenuItem } from '@sectile/vue/context-menu'
import { HostPortal } from '@sectile/vue/host-provider'
import { NumberField } from '@sectile/vue/number-field'
import { SliderRoot, SliderThumb, SliderTrack } from '@sectile/vue/slider'
import { SpinButtonRoot, SpinButtonInput } from '@sectile/vue/spin-button'
import { ToolbarItem, ToolbarRoot } from '@sectile/vue/toolbar'
import { edgePlacement } from '@sectile/dom/placement'
import { createPopover } from '@sectile/dom/popover'
import { createDialog } from '@sectile/dom/dialog'
import { createTooltip } from '@sectile/dom/tooltip'
import { connectLayerHost } from '@sectile/dom/layer-host'
import { createToast, isToastCountdownPaused } from '@sectile/dom/toast'
import { PopoverRoot, PopoverTrigger, PopoverContent, PopoverPortal } from '@sectile/vue/popover'
import { TooltipRoot, TooltipTrigger, TooltipContent } from '@sectile/vue/tooltip'
import { MenuButtonRoot, MenuButtonTrigger, MenuButtonContent, MenuButtonList } from '@sectile/vue/menu-button'
import { NavigationMenuRoot, NavigationMenuTrigger, NavigationMenuContent, NavigationMenuLink } from '@sectile/vue/navigation-menu'
import { createCarousel } from '@sectile/dom/carousel'
import { connectMediaGesture } from '@sectile/dom/media-gesture'
import { SequenceReorderRoot, SequenceReorderItem, TreeReorderDropTarget, TreeReorderHandle, TreeReorderItem, TreeReorderRoot } from '@sectile/vue/reorder'
import { TagsInputRoot, TagsInputInput } from '@sectile/vue/tags-input'
import { PinInputRoot, PinInputInput } from '@sectile/vue/pin-input'
import { ToastProvider, ToastViewport } from '@sectile/vue/toast'
import { EditableRoot, EditableInput, EditablePreview, EditableEditTrigger } from '@sectile/vue/editable'
import { ColorPickerRoot, ColorPickerTextInput } from '@sectile/vue/color-picker'
import { QuantityFieldRoot, QuantityFieldInput, createStandardQuantityPolicies } from '@sectile/vue/quantity-field'
import { DateField } from '@sectile/vue/temporal/date-field'
import { TimeField } from '@sectile/vue/temporal/time-field'
import { DateTimeField } from '@sectile/vue/temporal/date-time-field'
import { TimePickerRoot, TimePickerInput, TimePickerTrigger, TimePickerContent, TimePickerColumn, TimePickerItem } from '@sectile/vue/temporal/time-picker'
import { createDateFieldFormat } from '@sectile/temporal/date-field'
import { createTimeFieldFormat } from '@sectile/temporal/time-field'
import { createDateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { DateRangeFieldRoot, DateRangeFieldStartInput, DateRangeFieldEndInput } from '@sectile/vue/temporal/date-range-field'
import { TimeRangeFieldRoot, TimeRangeFieldStartInput, TimeRangeFieldEndInput } from '@sectile/vue/temporal/time-range-field'
import { DatePickerRoot, DatePickerInput, DatePickerTrigger, DatePickerContent, DatePickerGrid, DatePickerCell } from '@sectile/vue/temporal/date-picker'
import * as popoverModule from '@sectile/vue/popover'
import * as dialogModule from '@sectile/vue/dialog'
import * as selectModule from '@sectile/vue/select'
import * as menuButtonModule from '@sectile/vue/menu-button'
import * as datePickerModule from '@sectile/vue/temporal/date-picker'
import { TreeGridRoot, TreeGridRow, TreeGridCell, TreeGridEditor } from '@sectile/vue/tree-grid'
import { useDataGrid, createDataGridComponents } from '@sectile/vue/data-grid'
import { useDataTreeGrid, createDataTreeGridComponents } from '@sectile/vue/data-tree-grid'
import { TreeSelectRoot, TreeSelectInput, TreeSelectContent, TreeSelectItem, TreeSelectValue } from '@sectile/vue/tree-select'
import { DateTimeRangeFieldRoot, DateTimeRangeFieldStartInput, DateTimeRangeFieldEndInput } from '@sectile/vue/temporal/date-time-range-field'
import {
  DateTimeRangePickerRoot, DateTimeRangePickerStartTimeInput, DateTimeRangePickerEndTimeInput, DateTimeRangePickerTrigger,
  DateTimeRangePickerContent, DateTimeRangePickerGrid, DateTimeRangePickerCell, DateTimeRangePickerTimeChoices, DateTimeRangePickerStartDateTimeInput,
} from '@sectile/vue/temporal/date-time-range-picker'

const host = document.querySelector('#probe')
const style = document.createElement('style')
style.textContent = '[data-probe-panel]{opacity:1;transition:opacity 600ms linear}[data-probe-panel][data-state=closed]{opacity:0}'
document.head.append(style)
let app, media, topLayerHostState, topLayerToastState, placementState, vueSheetState
const settle = async () => { await nextTick(); await nextTick() }
const reset = () => { media?.disconnect(); media = undefined; app?.unmount(); app = undefined; host.replaceChildren(); composing.clear() }
const events = [], writes = [], valueWrites = [], nativeMutations = []
const mutation = record => { if (nativeMutations.length === 100) nativeMutations.shift(); nativeMutations.push(record) }
for (const prototype of [HTMLInputElement.prototype, HTMLTextAreaElement.prototype]) {
  for (const key of ['defaultValue','placeholder','type','readOnly','disabled']) {
    const property = Object.getOwnPropertyDescriptor(prototype,key); if (!property?.set) continue
    Object.defineProperty(prototype,key,{...property,set(next){mutation({id:this.id,key,value:next,composing:composing.has(this)});property.set.call(this,next)}})
  }
}
for (const method of ['setAttribute','removeAttribute']) {
  const original=Element.prototype[method]
  Element.prototype[method]=function(...args){if(this instanceof HTMLInputElement||this instanceof HTMLTextAreaElement)mutation({id:this.id,method,args,composing:composing.has(this)});return original.apply(this,args)}
}
const composing = new Set()
for (const type of ['compositionstart', 'compositionupdate', 'compositionend', 'input', 'keydown', 'keyup']) document.addEventListener(type, event => {
  if (type === 'compositionstart') composing.add(event.target)
  if (type === 'compositionend') composing.delete(event.target)
  if (events.length < 1000) {
    const record = { id: event.target.id, type, data: event.data, value: event.target.value,
      ...(type.startsWith('key') ? { key: event.key, code: event.code, composing: event.isComposing,
        alt: event.altKey, ctrl: event.ctrlKey, meta: event.metaKey, shift: event.shiftKey } : {}) }
    events.push(record)
    queueMicrotask(() => { record.prevented = event.defaultPrevented })
  }
}, true)
for (const prototype of [HTMLInputElement.prototype, HTMLTextAreaElement.prototype]) {
const value = Object.getOwnPropertyDescriptor(prototype, 'value')
const selection=prototype.setSelectionRange
prototype.setSelectionRange=function(...args){const record={id:this.id,selection:args,composing:composing.has(this)}
  if(valueWrites.length<1000)valueWrites.push(record);if(record.composing)writes.push(record);return selection.apply(this,args)}
Object.defineProperty(prototype, 'value', { ...value, set(next) {
  if(valueWrites.length<1000)valueWrites.push({id:this.id,before:value.get.call(this),value:next,composing:composing.has(this)})
  if (composing.has(this)) writes.push({ id: this.id, value: next })
  value.set.call(this, next)
} })
}

window.sectileProbe = {
  async escapeOwnership() {
    reset()
    const result = { cancels: 0, commits: [] }
    this.escapeResult = result
    app = createApp({
      setup() {
        let modal
        return () => [
          h('button', { id: 'escape-native-open', onClick: () => modal.showModal() }, 'Open native dialog'),
          h('dialog', { id: 'escape-native', ref: element => { modal = element }, onCancel: () => { result.cancels++ } }, [
            h(SelectRoot, { items: ['name'], defaultValue: 'name', position: false }, () => [
              h(SelectTrigger, { id: 'escape-select-trigger' }, () => 'Sort order'),
              h(SelectContent, {}, () => h(SelectViewport, {}, () => h(SelectItem, { value: 'name' }, () => 'Name'))),
            ]),
          ]),
          h(DialogRoot, {}, () => [
            h(DialogTrigger, { 'data-escape-opener': '' }, () => 'Open editor'),
            h(DialogContent, { 'data-escape-editor': '', label: 'Edit count' }, () =>
              h(NumberField, { id: 'escape-number', defaultValue: '12', 'onUpdate:modelValue': value => { result.commits.push(value) } })),
          ]),
        ]
      },
    })
    app.mount(host)
    await settle()
  },
  async contextInvocation(controlled) {
    reset()
    const items = [{ id: 'rename', parentID: null }]
    const open = shallowRef(false), opening = shallowRef(), flip = shallowRef(true)
    const requests = []
    this.contextRequests = requests
    let caller, owner
    const openAtSelection = () => {
      const request = { anchorRect: { x: 240, y: 160, width: 30, height: 25 }, restoreFocusTarget: caller }
      if (controlled) { opening.value = request; open.value = true }
      else owner.openAt(request)
    }
    app = createApp({ render: () => [
      h('button', { id: 'context-open-at', ref: element => { caller = element }, onClick: openAtSelection }, 'Selection commands'),
      h('button', { id: 'context-reconfigure', onClick: () => { flip.value = !flip.value } }, 'Reconfigure'),
      h('button', { id: 'context-accept', onClick: () => { opening.value = undefined; open.value = true } }, 'Accept opening'),
      h('button', { id: 'context-reject', onClick: () => { opening.value = null } }, 'Reject opening'),
      h(ContextMenuRoot, {
        ref: value => { owner = value }, items, flip: flip.value,
        ...(controlled ? {
          open: open.value, opening: opening.value,
          'onUpdate:open': value => {
            requests.push(value)
            if (!value) { open.value = false; opening.value = undefined }
          },
        } : {}),
      }, () => [
        h(ContextMenuTrigger, {
          'data-context-trigger': '', style: { display: 'block', marginTop: '28px', padding: '18px' },
          onContextmenu: event => { this.contextPointer = [event.clientX, event.clientY] },
        }, () => 'Canvas surface'),
        h(ContextMenuContent, { 'data-context-content': '' }, () => h(ContextMenuList, null, () => h(ContextMenuItem, { value: 'rename' }, () => 'Rename'))),
      ]),
    ] })
    app.mount(host)
    await settle()
  },
  async treeSelectLabel(refuse = false) {
    reset()
    const nodes = [{ id: 'oak', parentID: null }, { id: 'birch', parentID: null }]
    const names = { oak: 'Oak', birch: 'Birch' }
    const open = ref(false)
    const selectedLabel = ids => ids.map(id => names[id]).join(', ')
    app = createApp({ render: () => h('form', null, h(TreeSelectRoot, {
      nodes, name: 'tree', position: false, label: 'Tree', defaultInputValue: 'o', matches: ['oak', 'birch'], selectedLabel,
      ...(refuse ? { modelValue: ['oak'], open: open.value, 'onUpdate:open': next => { if (next) open.value = next } } : { defaultValue: ['oak'] }),
    }, () => [
      h(TreeSelectInput, { asChild: true, 'aria-describedby': 'tree-help tree-value' }, () => h('input')),
      h(TreeSelectValue, { id: 'tree-value' }),
      h('span', { id: 'tree-help' }, 'Type to search'),
      h(TreeSelectContent, null, () => nodes.map(node => h(TreeSelectItem, { value: node.id }, () => names[node.id]))),
    ])) })
    app.mount(host)
    await settle()
  },
  async remoteGroupSelection() {
    reset()
    const controller = useDataTreeGrid({ defaultRowSelection: { kind: 'explicit-rows', rowIDs: ['a', 'outside'] } })
    const state = () => controller.getSnapshot().tabular.state
    const Grid = createDataTreeGridComponents(controller)
    const aggregate = ref(null)
    const intents = []
    const syncMembership = (membershipRevision) => {
      const { sourceGeneration, matchRevision } = state()
      controller.dispatch({ type: 'sync-group-membership-revision', sourceGeneration, matchRevision, membershipRevision })
    }
    const refresh = () => {
      const { sourceGeneration, matchRevision, rowSelectionRevision, groupSelection, rowSelection } = state()
      aggregate.value = { totalLeafCount: 2, selectedLeafCount: rowSelection.rowIDs.filter(id => id === 'a' || id === 'b').length,
        scope: { groupID: 'g', sourceGeneration, matchRevision, rowSelectionRevision, membershipRevision: groupSelection.membershipRevision } }
    }
    syncMembership(1)
    refresh()
    this.remoteGroup = {
      async membership(revision) { syncMembership(revision); await settle() },
      async refresh() { refresh(); await settle() },
      async reply(index, changedRowIDs) {
        const { requestID, scope } = intents[index]
        controller.dispatch(changedRowIDs === null ? { type: 'fail-group-leaf-selection', requestID, scope }
          : { type: 'resolve-group-leaf-selection', requestID, scope, changedRowIDs })
        await settle()
        return { selected: state().rowSelection.rowIDs, error: state().groupSelection.error?.code }
      },
    }
    app = createApp({ render: () => h(Grid.Provider, null, () => h(Grid.Root, {
      onCommand(command) { if (command.type === 'request-bulk-selection') intents.push(command.target.intent) },
    }, () => h(Grid.BulkSelectionControl, {
      asChild: true, target: { kind: 'group-leaves', groupID: 'g' }, groupSelection: aggregate.value,
    }, () => h('input', { type: 'checkbox', 'aria-label': 'Remote group' })))) })
    app.onUnmount(() => controller.dispose())
    app.mount(host)
    await settle()
  },
  async timePickerPrecision() {
    reset()
    const precision = ref('millisecond')
    const errors = []
    let picker
    this.timePrecision = async next => { precision.value = next; await settle(); return errors }
    this.timePickerChoice = async () => { picker.selectChoice('minute', 45); await settle() }
    app = createApp({ render: () => h(TimePickerRoot, {
      precision: precision.value, defaultValue: { hour: 9, minute: 30, second: 1, millisecond: 125 }, ref: instance => { picker = instance },
    }, () => h(TimePickerInput, { id: 'time-precision' })) })
    app.config.errorHandler = error => errors.push(error.cause.code)
    app.mount(host)
    this.timePrecisionInput = host.querySelector('#time-precision')
    await settle()
  },
  async dateTimeRangeChoices(custom = false) {
    reset()
    const value = ref(null), proposals = []
    const start = { year: 2026, month: 8, day: 22 }, end = { ...start, day: 24 }
    const format = custom ? createDateTimeFieldFormat({
      date: createDateFieldFormat({ order: ['year', 'month', 'day'] }),
      time: createTimeFieldFormat({ precision: 'minute', literals: ['', '·', ''] }), separator: ' @ ',
    }) : undefined
    this.dateTimeRangeProposals = proposals
    app = createApp({ render: () => h(DateTimeRangePickerRoot, {
      modelValue: value.value, referenceDate: start, position: false, format,
      'onUpdate:modelValue': next => { proposals.push(next); value.value = next },
    }, () => [
      h(DateTimeRangePickerStartTimeInput, { 'aria-label': 'Start input' }),
      h(DateTimeRangePickerEndTimeInput, { 'aria-label': 'End input' }),
      ...(custom ? [h(DateTimeRangePickerStartDateTimeInput, { 'aria-label': 'Start display' })] : []),
      h(DateTimeRangePickerTrigger, null, () => 'Choose date and times'),
      h(DateTimeRangePickerContent, null, () => [
        h(DateTimeRangePickerGrid, null, () => h('div', { role: 'row' }, [start, end].map(date =>
          h(DateTimeRangePickerCell, { value: date, key: date.day }, () => String(date.day))))),
        h(DateTimeRangePickerTimeChoices, { endpoint: 'start', label: 'Start choices' }),
        h(DateTimeRangePickerTimeChoices, { endpoint: 'end', label: 'End choices' }),
      ]),
    ]) })
    app.mount(host); await settle()
  },
  async dateClipboard() {
    await this.field('date')
    const input = host.querySelector('#date')
    const source = document.createElement('input')
    source.id = 'clipboard-source'
    source.value = '19'
    host.append(source)
    const events = this.dateClipboardEvents = []
    input.addEventListener('paste', event => {
      events.push({ type: 'paste', trusted: event.isTrusted, text: event.clipboardData.getData('text/plain') })
    })
    input.addEventListener('beforeinput', event => {
      if (event.data === 'x') queueMicrotask(() => events.push({ type: 'rejection', trusted: event.isTrusted, prevented: event.defaultPrevented }))
    })
  },
  async composedTrigger(kind, options = {}) {
    reset()
    const open = ref(false), disabled = ref(false), moved = ref(false), errors = [], requests = []
    const [Root, Trigger, Content] = kind === 'menu'
      ? [MenuButtonRoot, MenuButtonTrigger, MenuButtonContent] : [PopoverRoot, PopoverTrigger, PopoverContent]
    this.composed = { get open() { return open.value }, errors, requests }
    this.moveComposed = async () => { moved.value = true; await settle() }
    this.disableComposed = async () => { disabled.value = true; await settle() }
    app = createApp({ render: () => h(Root, { ...(kind === 'menu' ? { items: [{ id: 'a', parentID: null }] } : {}),
      label: 'Actions', position: false, autoFocus: false, ...options, open: open.value, disabled: disabled.value,
      'onUpdate:open': value => { requests.push(value); open.value = value } }, { default: () => [
      h(TooltipRoot, { position: false, disabled: disabled.value }, { default: () => [
        h(Teleport, { to: document.body, disabled: !moved.value }, [h(TooltipTrigger, { asChild: true }, {
          default: () => h(Trigger, { asChild: true }, { default: () => h(Fragment, null, [h('button', { 'data-composed-native': '' }, 'Open actions')]) }),
        })]), h(TooltipContent, null, { default: () => 'Action help' }),
      ] }), h(Content, { tabindex: -1 }, kind === 'menu' ? { default: () => h(MenuButtonList) } : undefined),
    ] }) })
    app.config.errorHandler = error => errors.push(String(error))
    app.mount(host); await settle()
  },
  async navigationMenu() {
    reset()
    const items = [
      { id: 'docs', parentID: null }, { id: 'guide', parentID: 'docs' },
      { id: 'more', parentID: 'docs' }, { id: 'api', parentID: 'more' },
      { id: 'unavailable', parentID: null }, { id: 'blocked', parentID: 'unavailable' },
    ]
    const trigger = (value, label) => h(NavigationMenuTrigger, {
      value, as: 'button', type: 'button', 'data-navigation-probe': value,
    }, () => label)
    const link = (value, label) => h(NavigationMenuLink, {
      value, as: 'a', href: '#navigation-' + value, 'data-navigation-probe': value,
    }, () => label)
    app = createApp({
      render: () => h(NavigationMenuRoot, {
        as: 'nav', label: 'Documentation', items, disabledItems: ['unavailable'],
        style: { display: 'flex', gap: '1rem' },
      }, () => [
        trigger('docs', 'Docs'),
        h(NavigationMenuContent, { for: 'docs' }, () => [
          link('guide', 'Guide'), trigger('more', 'More'),
          h(NavigationMenuContent, { for: 'more' }, () => link('api', 'API')),
        ]),
        trigger('unavailable', 'Unavailable'),
        h(NavigationMenuContent, { for: 'unavailable' }, () => link('blocked', 'Blocked')),
      ]),
    })
    app.mount(host)
    await settle()
  },
  navigationMenuState() {
    const values = selector => Array.from(host.querySelectorAll(selector), element => element.dataset.navigationProbe)
    return {
      focused: document.activeElement?.getAttribute('data-navigation-probe') ?? null,
      expanded: values('[data-navigation-probe][aria-expanded="true"]'),
      highlighted: values('[data-navigation-probe][data-highlighted]'),
    }
  },
  // An owner that renders in its own handler, with options written inline. Browsers run microtasks between the listeners
  // of one event, so its new options arrive while the control still waits for that event. Scripted events do not do this.
  async rendersInHandlers() {
    reset()
    const turns = ref(0), items = shallowRef(['a', 'b']), ids = ['a', 'b', 'c']
    const render = () => { turns.value++ }
    const replaceItems = () => { items.value = ['x', 'y'] }
    app = createApp({ render: () => h('div', { 'data-turns': turns.value }, [
      h(ToolbarRoot, { items: [...ids], label: 'Tools', onKeydown: render }, () => ids.map(id => h(ToolbarItem, { key: id, value: id, id: `tool-${id}` }, () => id))),
      h(SpinButtonRoot, { defaultValue: 1, min: 0, max: 99, policies: {} }, () => h(SpinButtonInput, { id: 'rendered-spin', 'aria-label': 'Amount', onInput: render })),
      h(SliderRoot, { defaultValue: 0, min: 0, max: 100, label: 'Level', formatValue: value => `${value}%`, 'onUpdate:modelValue': render }, () =>
        h(SliderTrack, { id: 'rendered-track', style: 'display:block;width:200px;height:20px;touch-action:none' }, () => h(SliderThumb, { id: 'rendered-thumb' }))),
      h(MenuButtonRoot, { items: items.value.map(id => ({ id, parentID: null })), label: 'Actions' }, () => [
        h(MenuButtonTrigger, { onKeydown: replaceItems }, () => 'Actions'),
        h(MenuButtonContent, null, () => h(MenuButtonList, null, () => items.value.map(id => h(ContextMenuItem, { key: id, value: id, id: `action-${id}` }, () => id)))),
      ]),
    ]) })
    app.mount(host)
    await settle()
  },
  // A top-layer host paints every hosted layer in Core order while Sectile
  // keeps dismissal, refusal and focus. Stages leave pixels for the runner.
  topLayerHost(stage) {
    const state = topLayerHostState
    const shown = element => element.matches(':popover-open')
    // Hit testing follows paint order, so the topmost element names the painted layer.
    const hit = (x, y) => {
      const target = document.elementFromPoint(x, y)
      return ['popover', 'overlay', 'dialog', 'refused', 'cover'].find(name => topLayerHostState?.[name]?.contains(target)) ?? null
    }
    if (stage === 'open') {
      reset()
      const style = document.createElement('style')
      // Caller-owned admission of the UA [popover] style.
      style.textContent = '[data-top-layer-probe]{inset:auto;margin:0;padding:0;border:0;overflow:visible;color:inherit}'
      const cover = document.createElement('div')
      cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgb(255,0,0);'
      const popover = document.createElement('div'), input = document.createElement('input'), open = document.createElement('button')
      const overlay = document.createElement('div'), dialog = document.createElement('div'), close = document.createElement('button')
      const refused = document.createElement('div')
      popover.style.cssText = 'position:fixed;left:100px;top:100px;width:200px;height:200px;background:rgb(0,128,0);'
      overlay.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;background:rgb(255,255,0);'
      dialog.style.cssText = 'position:fixed;left:200px;top:200px;width:200px;height:200px;background:rgb(0,0,255);'
      refused.style.cssText = 'position:fixed;left:500px;top:100px;width:100px;height:100px;background:rgb(0,128,0);'
      for (const element of [popover, overlay, dialog, refused]) element.dataset.topLayerProbe = ''
      input.id = 'top-layer-input'; open.id = 'top-layer-open'; close.id = 'top-layer-close'
      popover.append(input, open); dialog.append(close)
      document.head.append(style); document.body.append(cover, popover, overlay, dialog, refused)
      const host = connectLayerHost({ element: document.body, policy: { key: 'probe-top-layer', capacity: 4, topLayer: true } })
      if (!host.ok) throw new Error(host.error.message)
      const popup = createPopover({ root: popover, layerHost: host.value, defaultOpen: true, autoFocus: true, initialFocus: input, label: 'Top-layer popover' })
      const modal = createDialog({ root: dialog, overlay, layerHost: host.value, defaultOpen: false, label: 'Top-layer dialog', restoreFocusTarget: open })
      const controlled = createPopover({ root: refused, layerHost: host.value, open: true, onOpenChange() {}, autoFocus: false, label: 'Refusing popover' })
      open.addEventListener('click', () => modal.handleEvent('open'))
      topLayerHostState = { style, cover, popover, input, open, overlay, dialog, close, refused, host: host.value, popup, modal, controlled }
      return { popover: shown(popover), refused: shown(refused), focused: document.activeElement === input,
        attributes: [popover, refused].map(element => element.getAttribute('popover')), hits: [hit(150, 150), hit(550, 150), hit(800, 600)] }
    }
    if (stage === 'modal') {
      state.open.click()
      return { popover: shown(state.popover), overlay: shown(state.overlay), dialog: shown(state.dialog),
        focused: document.activeElement === state.close, inert: state.popover.inert || state.popover.closest('[inert]') !== null,
        hits: [hit(250, 250), hit(150, 150), hit(550, 150)] }
    }
    if (stage === 'moved') {
      // Reinsertion removes the node first, which hides a shown popover.
      state.modal.prepareMove(); document.body.append(state.overlay, state.dialog); state.modal.completeMove()
      return { overlay: shown(state.overlay), dialog: shown(state.dialog), focused: document.activeElement === state.close,
        hits: [hit(250, 250), hit(150, 150)] }
    }
    if (stage === 'dismissed') {
      return { popover: shown(state.popover), overlay: shown(state.overlay), dialog: shown(state.dialog),
        dialogAttribute: state.dialog.getAttribute('popover'), focused: document.activeElement === state.open, hits: [hit(150, 150)] }
    }
    if (stage === 'refused') return { refused: shown(state.refused), open: state.controlled.getSnapshot().state.open }
    state.controlled.disconnect(); state.modal.disconnect(); state.popup.disconnect(); state.host.disconnect()
    const elements = [state.popover, state.overlay, state.dialog, state.refused]
    const result = { shown: elements.filter(shown).length, attributes: elements.filter(element => element.hasAttribute('popover')).length }
    for (const element of [state.style, state.cover, ...elements]) element.remove()
    topLayerHostState = undefined
    return result
  },
  // An open popover becomes a modal sheet and returns; `read` reports what a user could have lost.
  async placementSwitch(stage, { topLayer, trapFocus } = {}) {
    const frames = async () => { for (let index = 0; index < 3; index++) await new Promise(requestAnimationFrame) }
    if (stage === 'open') {
      reset()
      const make = (name, parent, css = '') => {
        const element = document.createElement(name)
        element.style.cssText = css
        parent.append(element)
        return element
      }
      // An application places the sheet; unstyled it would sit below the page and hide the child with its opener.
      const style = make('style', document.head)
      style.textContent = '[data-probe-switch][data-placement=edge]{position:fixed;inset:0 0 0 auto;margin:0}'
      const page = make('main', document.body, 'height:3000px;')
      const trigger = make('button', page, 'margin:120px;')
      const root = make('section', document.body, 'width:240px;padding:0;border:0;')
      root.dataset.probeSwitch = ''
      const input = make('input', root), scroller = make('div', root, 'height:80px;overflow:auto;')
      make('div', scroller, 'height:600px;')
      const opener = make('button', root), child = make('section', document.body, 'width:80px;height:40px;'), backdrop = make('div', document.body, 'position:fixed;inset:0;')
      const host = topLayer ? connectLayerHost({ element: document.body, policy: { key: 'probe-placement', capacity: 4, topLayer: true } }) : undefined
      if (host !== undefined && !host.ok) throw new Error(host.error.message)
      const events = [], layer = host === undefined ? {} : { layerHost: host.value }
      const log = name => ({ onOpenChangeRequest: () => { events.push(`${name}:request`) }, onOpenChange: () => { events.push(`${name}:change`) },
        onInitialFocus: () => { events.push(`${name}:initial-focus`) }, onFocusRestore: () => { events.push(`${name}:focus-restore`) } })
      const popover = createPopover({ root, trigger, defaultOpen: true, label: 'Filter', ...layer, ...log('parent'), ...(trapFocus === undefined ? {} : { trapFocus }) })
      const nested = createPopover({ root: child, trigger: opener, defaultOpen: true, label: 'Help', ...layer, ...log('child') })
      await frames()
      input.value = 'draft text'; input.focus(); input.setSelectionRange(2, 5)
      scroller.scrollTop = 140
      for (const type of ['focusin', 'focusout']) document.addEventListener(type, event => { if (placementState !== undefined && !placementState.typing) events.push(`${type}:${event.target.localName}`) })
      placementState = { style, page, trigger, root, input, scroller, child, backdrop, popover, nested, host: host?.value, events, parent: root.parentNode, typing: false }
    }
    const state = placementState
    if (stage === 'edge' || stage === 'anchored') {
      state.typing = false
      const result = stage === 'edge' ? state.popover.syncPlacement(edgePlacement({ side: 'right' }), { backdrop: state.backdrop }) : state.popover.syncPlacement(null)
      if (!result.ok) throw new Error(result.error.message)
      state.concealed = getComputedStyle(state.root).visibility === 'hidden'
      await frames()
    }
    if (stage === 'typing') { state.typing = true; return }
    if (stage === 'inside') return state.root.contains(document.activeElement)
    if (stage === 'refocus') { state.input.focus(); return }
    if (stage === 'cleanup') {
      placementState = undefined
      state.nested.disconnect(); state.popover.disconnect(); state.host?.disconnect()
      const result = { guards: document.querySelectorAll('[data-sectile-focus-guard]').length, overflow: document.body.style.overflow, inert: document.querySelectorAll('[inert]').length }
      for (const element of [state.style, state.page, state.root, state.child, state.backdrop]) element.remove()
      return result
    }
    return {
      placement: state.root.dataset.placement, side: state.root.dataset.side ?? null, backdrop: state.backdrop.dataset.placement ?? null,
      open: state.popover.getSnapshot().state.open, child: state.nested.getSnapshot().state.open, concealed: state.concealed === true,
      focused: document.activeElement === state.input, value: state.input.value, selection: [state.input.selectionStart, state.input.selectionEnd],
      scrollTop: state.scroller.scrollTop, inert: state.page.closest('[inert]') !== null, childInert: state.child.closest('[inert]') !== null,
      locked: getComputedStyle(document.body).overflow === 'hidden', guards: document.querySelectorAll('[data-sectile-focus-guard]').length,
      moved: state.root.parentNode !== state.parent, events: [...state.events],
    }
  },
  // The `sheet` prop of a Vue root: `stage` mounts it closed, changes the value, or reads what a user could have lost.
  async vueSheet(stage, { kind, handle } = {}) {
    const frames = async (count = 3) => { for (let index = 0; index < count; index++) await new Promise(requestAnimationFrame) }
    if (stage === 'mount') {
      reset()
      const item = { id: 'first', parentID: null }
      const filler = [h('div', { 'data-sheet-scroller': '', style: 'height:60px;overflow:auto' }, h('div', { style: 'height:400px' })), h('input', { id: 'sheet-input' })]
      const families = {
        popover: { module: popoverModule, name: 'Popover', props: { side: 'right', label: 'Filter' }, body: () => filler },
        dialog: { module: dialogModule, name: 'Dialog', props: { modal: false, label: 'Filter' }, body: () => filler },
        select: { module: selectModule, name: 'Select', props: { items: ['first', 'last'], side: 'right' }, body: () => h(SelectViewport, {}, { default: () => ['first', 'last'].map(value => h(SelectItem, { value, id: `sheet-${value}` }, { default: () => value })) }) },
        'menu-button': { module: menuButtonModule, name: 'MenuButton', props: { items: [item], side: 'right' }, body: () => h(MenuButtonList, {}, { default: () => h(menuButtonModule.MenuItem,{ value: 'first' }, { default: () => 'First' }) }) },
        'date-picker': { module: datePickerModule, name: 'DatePicker', props: { label: 'Date', side: 'right', defaultValue: { year: 2026, month: 8, day: 22 } }, body: () => [...filler, h(DatePickerGrid)] },
      }
      const { module, name, props, body } = families[kind]
      const part = suffix => module[`${name}${suffix}`]
      const sheet = ref(false), log = [], sheetStyle = document.createElement('style')
      // High enough for a drag that closes it to end inside the window: Firefox reports wrong coordinates below it.
      sheetStyle.textContent = '[data-probe-sheet]{width:200px;background:#fff}[data-probe-sheet][data-placement=edge]{position:fixed;inset:auto 0 0;width:auto;min-height:200px;margin:0}'
      document.head.append(sheetStyle)
      app = createApp({ render: () => h(part('Root'), {
        ...props, sheet: sheet.value,
        onOpenChangeRequest: details => { log.push(`request:${details.open}:${details.open ? '' : details.reason}`) }, 'onUpdate:open': open => { log.push(`update:${open}`) },
      }, { default: slot => { vueSheetState.slot = slot.sheet; return [
        kind === 'date-picker' ? h(DatePickerInput) : null, h(part('Trigger'), { 'data-sheet-trigger': '', style: 'margin:80px' }, { default: () => 'Open' }),
        h(part('Portal'), {}, { default: () => [h(part('Overlay'), { style: 'position:fixed;inset:0' }), h(part('Content'), { 'data-probe-sheet': '' }, { default: () => [
          handle ? h(part('Handle'), { id: 'sheet-handle', style: 'height:24px;touch-action:none' }) : null, body(),
        ] })] }),
      ] } }) })
      vueSheetState = { sheet, log, style: sheetStyle, slot: undefined, painted: [] }
      app.mount(host)
      await frames()
    }
    const state = vueSheetState, content = document.querySelector('[data-probe-sheet]')
    if (stage === 'open-as-sheet') {
      document.querySelector('[data-sheet-trigger]').click()
      state.sheet.value = true
      for (let index = 0; index < 4; index++) {
        await new Promise(requestAnimationFrame)
        const shown = document.querySelector('[data-probe-sheet]'), box = shown.getBoundingClientRect()
        if (box.height > 0 && getComputedStyle(shown).visibility !== 'hidden') state.painted.push([shown.dataset.placement, Math.round(box.bottom) === innerHeight, Math.round(box.width) === document.documentElement.clientWidth])
      }
      return state.painted
    }
    if (stage === 'touch') {
      const input = document.querySelector('#sheet-input'), scroller = document.querySelector('[data-sheet-scroller]')
      if (input !== null) { input.value = 'draft text'; input.focus(); input.setSelectionRange(2, 5); scroller.scrollTop = 140 }
      state.focus = document.activeElement
      state.content = content
      state.log.length = 0
      return state.content.contains(state.focus)
    }
    if (stage === 'sheet' || stage === 'base') { state.sheet.value = stage === 'sheet'; await frames() }
    if (stage === 'cleanup') {
      reset()
      state.style.remove()
      vueSheetState = undefined
      return { guards: document.querySelectorAll('[data-sectile-focus-guard]').length, overflow: document.body.style.overflow, inert: document.querySelectorAll('[inert]').length }
    }
    const input = document.querySelector('#sheet-input'), box = content?.getBoundingClientRect(), trigger = document.querySelector('[data-sheet-trigger]').getBoundingClientRect()
    return {
      placement: content?.dataset.placement, state: content?.dataset.state, slot: state.slot, same: content === state.content, focused: document.activeElement === state.focus,
      kept: input === null ? null : [input.value, input.selectionStart, input.selectionEnd, document.querySelector('[data-sheet-scroller]').scrollTop],
      backdrop: document.querySelector('[data-part=overlay]') !== null, locked: getComputedStyle(document.body).overflow === 'hidden', outsideInert: host.closest('[inert]') !== null,
      atBottom: Math.round(box?.bottom ?? 0) === innerHeight, beside: (box?.left ?? 0) >= trigger.right - 1, log: [...state.log],
    }
  },
  // A toast viewport stays above top-layer hosted layers without losing focus or hover.
  topLayerToast(stage) {
    const hit = (x, y) => {
      const target = document.elementFromPoint(x, y)
      return ['viewport', 'popover', 'second', 'cover'].find(name => topLayerToastState?.[name]?.contains(target)) ?? null
    }
    let state = topLayerToastState
    // (200,450) is the toast under both popovers; (60,360) and (45,520) are each popover over the cover strip.
    const read = () => (state = topLayerToastState, { region: state.viewport.matches(':popover-open'), attribute: state.viewport.getAttribute('popover'),
      focused: document.activeElement === state.action, paused: isToastCountdownPaused(state.toast.getSnapshot().state),
      focusouts: state.focusouts, leaves: state.leaves, hits: [hit(200, 450), hit(60, 360), hit(45, 520)] })
    if (stage === 'prepare') {
      reset()
      const style = document.createElement('style')
      style.textContent = '[data-top-layer-probe]{inset:auto;margin:0;padding:0;border:0;overflow:visible;color:inherit}'
      const cover = document.createElement('div'), popover = document.createElement('div'), second = document.createElement('div')
      const viewport = document.createElement('section'), list = document.createElement('ol'), item = document.createElement('li'), action = document.createElement('button')
      cover.style.cssText = 'position:fixed;left:0;top:0;width:90px;height:100vh;z-index:2147483647;background:rgb(255,0,0);'
      popover.style.cssText = 'position:fixed;left:50px;top:350px;width:300px;height:200px;background:rgb(0,128,0);'
      second.style.cssText = 'position:fixed;left:40px;top:420px;width:320px;height:120px;background:rgb(0,96,0);'
      viewport.style.cssText = 'position:fixed;left:100px;top:400px;width:200px;height:100px;background:rgb(0,0,255);'
      for (const element of [popover, second, viewport]) element.dataset.topLayerProbe = ''
      action.id = 'top-layer-toast-action'; action.textContent = 'Undo'; action.style.cssText = 'width:200px;height:100px;'
      item.append(action); list.append(item); viewport.append(list)
      document.head.append(style); document.body.append(cover, popover, second, viewport)
      const host = connectLayerHost({ element: document.body, policy: { key: 'probe-top-layer-toast', capacity: 2, topLayer: true } })
      if (!host.ok) throw new Error(host.error.message)
      const toast = createToast({ root: viewport, defaultItems: [{ id: 'saved', title: 'Saved', durationMs: null }], autoDismiss: false })
      toast.setToastAttributes(item, 'saved')
      const make = (root, label) => createPopover({ root, layerHost: host.value, defaultOpen: false, autoFocus: false, closeOnInteractOutside: false, label })
      topLayerToastState = { style, cover, popover, second, viewport, action, host: host.value, toast,
        popup: make(popover, 'Covered popover'), stacked: make(second, 'Stacked popover'), focusouts: 0, leaves: 0 }
      viewport.addEventListener('focusout', () => { topLayerToastState.focusouts++ })
      viewport.addEventListener('mouseleave', () => { topLayerToastState.leaves++ })
      action.focus()
      return read()
    }
    if (stage === 'open') { state.popup.handleEvent('open'); return read() }
    // A later layer replays the already promoted region above it.
    if (stage === 'stack') { state.stacked.handleEvent('open'); return read() }
    if (stage === 'close') { state.stacked.handleEvent('close'); state.popup.handleEvent('close'); return read() }
    if (stage === 'read') return read()
    state.stacked.disconnect(); state.popup.disconnect(); state.toast.disconnect(); state.host.disconnect()
    const result = { attributes: [state.viewport, state.popover, state.second].filter(element => element.hasAttribute('popover')).length }
    for (const element of [state.style, state.cover, state.popover, state.second, state.viewport]) element.remove()
    topLayerToastState = undefined
    return result
  },
  // A shown popover escapes its clipping, transformed parent; placement must not.
  async topLayerPositioning() {
    reset()
    const frames = async () => { for (let index = 0; index < 3; index++) await new Promise(requestAnimationFrame) }
    const spacer = document.createElement('div'), clip = document.createElement('div'), anchor = document.createElement('button')
    spacer.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:3000px;'
    // A clip boundary would flip the root above the anchor and shift it left.
    clip.style.cssText = 'position:absolute;left:40px;top:0;width:120px;height:180px;overflow:hidden;transform:translateX(5px);'
    anchor.style.cssText = 'position:absolute;left:300px;top:140px;width:60px;height:40px;padding:0;border:0;'
    document.body.append(spacer, clip, anchor)
    const rows = []
    try {
      for (const strategy of ['absolute', 'fixed']) for (const mode of ['collision', 'native', 'frame']) {
        const root = document.createElement('div')
        root.popover = 'manual'; root.style.cssText = 'width:120px;height:80px;'
        clip.append(root); root.showPopover()
        const popup = createPopover({ root, anchor, side: 'bottom', align: 'center', strategy, sideOffset: 8,
          flip: mode !== 'native', shift: mode !== 'native', tracking: mode === 'frame' ? 'animation-frame' : 'events',
          whenAnchorHidden: 'keep', defaultOpen: true, autoFocus: false, label: 'Top-layer probe' })
        const sample = async () => {
          await frames()
          const a = anchor.getBoundingClientRect(), r = root.getBoundingClientRect()
          return { dx: r.x + r.width / 2 - (a.x + a.width / 2), dy: r.y - (a.bottom + 8), side: root.dataset.side }
        }
        try {
          const before = await sample()
          scrollTo(0, 100)
          const scrolled = await sample()
          rows.push({ strategy, mode, route: root.dataset.positionRoute, before, scrolled })
        } finally { scrollTo(0, 0); popup.disconnect(); root.hidePopover(); root.remove() }
      }
    } finally { spacer.remove(); clip.remove(); anchor.remove(); scrollTo(0, 0) }
    return rows
  },
  async positioning() {
    reset()
    const rows = []
    const previousDirection = document.documentElement.dir
    const frames = async () => { for (let index = 0; index < 3; index++) await new Promise(requestAnimationFrame) }
    try {
      for (const direction of ['ltr', 'rtl']) for (const strategy of ['fixed', 'absolute']) {
        document.documentElement.dir = direction
        for (const edge of [false, true]) for (const side of ['top', 'right', 'bottom', 'left']) for (const align of ['start', 'center', 'end']) {
          const anchor = document.createElement('button')
          anchor.style.cssText = `position:absolute;left:${edge ? innerWidth - 40 : 350}px;top:280px;width:60px;height:40px;padding:0;border:0;`
          const roots = [document.createElement('div'), document.createElement('div')]
          for (const root of roots) root.style.cssText = 'width:180px;height:100px;'
          document.body.append(anchor, ...roots)
          const a = anchor.getBoundingClientRect()
          // Only a surface that keeps an unseen anchor can take the CSS route.
          const options = { anchor, side, align, strategy, sideOffset: 8, flip: false, shift: false, whenAnchorHidden: 'keep', defaultOpen: true, autoFocus: false, label: 'Placement probe' }
          const native = createPopover({ ...options, root: roots[0] })
          const javascript = createPopover({ ...options, root: roots[1], anchorRect: { x: a.x, y: a.y, width: a.width, height: a.height } })
          try {
            await frames()
            const n = roots[0].getBoundingClientRect(), j = roots[1].getBoundingClientRect()
            rows.push({ direction, strategy, edge, side, align, nativeRoute: roots[0].dataset.positionRoute,
              jsRoute: roots[1].dataset.positionRoute, native: { x: n.x, y: n.y }, js: { x: j.x, y: j.y } })
          } finally { native.disconnect(); javascript.disconnect(); anchor.remove(); for (const root of roots) root.remove() }
        }
      }
      const anchor = document.createElement('button'), root = document.createElement('div')
      anchor.style.cssText = `position:absolute;left:250px;top:${innerHeight - 90}px;width:60px;height:40px;border:0;padding:0;`
      root.style.cssText = 'width:180px;height:500px;max-height:var(--sectile-position-available-height);overflow:auto;'
      document.body.append(anchor, root)
      const popup = createPopover({ root, anchor, side: 'bottom', align: 'start', strategy: 'fixed', avoidCollisions: false,
        whenAnchorHidden: 'keep', defaultOpen: true, autoFocus: false, label: 'Size probe' })
      let size
      try { await frames(); size = { route: root.dataset.positionRoute, height: root.getBoundingClientRect().height,
        expected: Math.max(0, innerHeight - anchor.getBoundingClientRect().bottom - 16) } }
      finally { popup.disconnect(); anchor.remove(); root.remove() }
      document.documentElement.dir = 'ltr'
      const scroller = document.createElement('div'), track = document.createElement('div'), button = document.createElement('button')
      const panel = document.createElement('div')
      scroller.style.cssText = 'position:absolute;left:100px;top:100px;width:300px;overflow:auto;'
      track.style.cssText = 'width:800px;height:60px;'; button.style.cssText = 'margin-left:200px;width:60px;height:40px;'
      panel.style.cssText = 'width:180px;height:100px;'; track.append(button); scroller.append(track); document.body.append(scroller, panel)
      const portaled = createPopover({ root: panel, anchor: button, side: 'bottom', align: 'start', strategy: 'fixed', avoidCollisions: false,
        whenAnchorHidden: 'keep', defaultOpen: true, autoFocus: false, label: 'Scroll probe' })
      let scroll
      try { await frames(); const before = button.getBoundingClientRect().x
        scroller.scrollLeft = 80; await frames(); scroll = { delta: before - button.getBoundingClientRect().x,
          anchorX: button.getBoundingClientRect().x, popupX: panel.getBoundingClientRect().x, route: panel.dataset.positionRoute } }
      finally { portaled.disconnect(); scroller.remove(); panel.remove() }
      return { rows, size, scroll }
    } finally { document.documentElement.dir = previousDirection }
  },
  async anchorHidden() {
    reset()
    const frames = async () => { for (let index = 0; index < 4; index++) await new Promise(requestAnimationFrame) }
    const spacer = document.createElement('div'), scroller = document.createElement('div'), track = document.createElement('div')
    const anchor = document.createElement('button'), outside = document.createElement('button')
    spacer.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:3000px;'
    scroller.style.cssText = 'position:absolute;left:100px;top:100px;width:200px;height:100px;overflow:auto;'
    track.style.cssText = 'width:100px;height:600px;'; anchor.style.cssText = 'margin-top:20px;width:60px;height:30px;'
    track.append(anchor); scroller.append(track); outside.style.cssText = 'position:fixed;right:10px;bottom:10px;'
    document.body.append(spacer, scroller, outside)
    const changes = {
      page: [() => scrollTo(0, 600), () => scrollTo(0, 0)],
      scroller: [() => { scroller.scrollTop = 300 }, () => { scroller.scrollTop = 0 }],
      ancestorDisplay: [() => { track.style.display = 'none' }, () => { track.style.display = '' }],
      display: [() => { anchor.style.display = 'none' }, () => { anchor.style.display = '' }],
      visibility: [() => { anchor.style.visibility = 'hidden' }, () => { anchor.style.visibility = '' }],
      removed: [() => { anchor.remove() }, () => { track.append(anchor) }],
    }
    const make = (tag, name, extra = {}) => {
      const root = document.createElement(tag)
      root.style.cssText = 'width:160px;height:60px;'
      document.body.append(root)
      const reasons = []
      const popup = (tag === 'span' ? createTooltip : createPopover)({ root, anchor, strategy: 'fixed', defaultOpen: true, label: name,
        ...(tag === 'span' ? { trigger: anchor } : { autoFocus: false }),
        onOpenChangeRequest: details => { if (!details.open) reasons.push(details.reason) }, ...extra })
      const sample = () => ({ open: popup.getSnapshot().state.open, visibility: popup.getSnapshot().state.open ? getComputedStyle(root).visibility : 'closed', inert: root.inert })
      return { root, popup, reasons, sample, destroy() { popup.destroy(); root.remove() } }
    }
    const policies = {
      hide: {}, close: { whenAnchorHidden: 'close' },
      keepCSS: { whenAnchorHidden: 'keep', flip: false, shift: false }, keepMeasured: { whenAnchorHidden: 'keep', tracking: 'animation-frame' },
    }
    const rows = []
    try {
      for (const [policy, options] of Object.entries(policies)) for (const [name, [away, back]] of Object.entries(changes)) {
        const probe = make('div', 'Anchor probe', options)
        try {
          await frames()
          const before = probe.sample(), route = probe.root.dataset.positionRoute
          away(); await frames()
          const gone = probe.sample()
          back(); await frames()
          rows.push({ policy, name, route, before, gone, back: probe.sample(), reasons: probe.reasons })
        } finally { back(); probe.destroy() }
      }
      // A tooltip opened from a popup that becomes hidden.
      const outer = make('div', 'Outer probe'), tooltipRoot = document.createElement('span'), inner = document.createElement('button')
      outer.root.append(inner); document.body.append(tooltipRoot)
      let nested
      try {
        const tooltip = createTooltip({ root: tooltipRoot, trigger: inner, defaultOpen: false })
        try {
          await frames(); tooltip.handleEvent('open'); await frames()
          scrollTo(0, 600); await frames()
          nested = { outer: outer.sample().visibility, open: tooltip.getSnapshot().state.open,
            visibility: getComputedStyle(tooltipRoot).visibility }
          scrollTo(0, 0); await frames()
          nested.back = getComputedStyle(tooltipRoot).visibility
        } finally { tooltip.destroy() }
      } finally { scrollTo(0, 0); tooltipRoot.remove(); outer.destroy() }
      // A hidden popover over another overlay passes Escape and an outside press to it.
      const passed = []
      for (const input of ['escape', 'press']) {
        const under = make('div', 'Under probe', { anchor: outside, closeOnInteractOutside: true })
        const over = make('div', 'Over probe')
        try {
          await frames(); scrollTo(0, 600); await frames()
          if (input === 'escape') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
          else spacer.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
          await frames()
          passed.push({ input, under: under.popup.getSnapshot().state.open, over: over.popup.getSnapshot().state.open, reasons: under.reasons })
        } finally { scrollTo(0, 0); over.destroy(); under.destroy() }
      }
      return { rows, nested, passed }
    } finally { spacer.remove(); scroller.remove(); outside.remove(); scrollTo(0, 0) }
  },
  anchorFocus() {
    reset()
    const spacer = document.createElement('div'), anchor = document.createElement('button'), root = document.createElement('div'), inner = document.createElement('button')
    spacer.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:3000px;'
    anchor.style.cssText = 'position:absolute;left:100px;top:100px;width:60px;height:30px;'
    root.style.cssText = 'width:160px;height:60px;'; root.dataset.focusPanel = ''; inner.textContent = 'Inside'
    root.append(inner); document.body.append(spacer, anchor, root)
    const popup = createPopover({ root, trigger: anchor, strategy: 'fixed', defaultOpen: true, autoFocus: false, label: 'Focus probe' })
    this.anchorFocusProbe = {
      sample: () => ({ visibility: getComputedStyle(root).visibility,
        focus: document.activeElement === inner ? 'inside' : document.activeElement === anchor ? 'trigger' : 'elsewhere' }),
      scroll: async (y) => { scrollTo(0, y); for (let index = 0; index < 4; index++) await new Promise(requestAnimationFrame) },
      dispose: () => { popup.destroy(); spacer.remove(); anchor.remove(); root.remove(); scrollTo(0, 0) },
    }
  },
  async anchorRetargeting(kind, initialTracking) {
    reset()
    const [Root, Content] = kind === 'popover' ? [PopoverRoot, PopoverContent] : [TooltipRoot, TooltipContent]
    const targets = [120, 350, 560].map((x, index) => {
      const button = document.createElement('button')
      button.style.cssText = `position:fixed;left:${x}px;top:110px;width:80px;height:32px;`
      button.textContent = String(index + 1)
      return button
    })
    host.before(...targets)
    const anchor = shallowRef(targets[0]), tracking = ref(initialTracking), open = ref(true), wide = ref(false)
    const positioned = []
    const content = () => host.querySelector('[data-retarget-panel]')
    const frame = () => new Promise(requestAnimationFrame)
    const place = async () => { await frame(); await frame(); await frame() }
    app = createApp({ render: () => h(Root, {
      open: open.value, anchor: anchor.value, tracking: tracking.value, autoFocus: false, whenAnchorHidden: 'keep',
      avoidCollisions: false, strategy: 'fixed', side: 'bottom', align: 'start',
      onAnchorPositioned: target => positioned.push({ target: targets.indexOf(target), x: content().getBoundingClientRect().x }),
    }, { default: () => h(Content, { 'data-retarget-panel': '', style: { width: wide.value ? '240px' : '150px', height: '40px' } },
      { default: () => kind === 'popover' ? h('input', { id: 'retarget-input' }) : 'Supporting text' }) }) })
    try {
      app.mount(host)
      await settle()
      await place()
      const panel = content()
      const snapshot = () => {
        const bounds = panel.getBoundingClientRect()
        return {
          x: bounds.x, route: panel.dataset.positionRoute ?? null, visible: getComputedStyle(panel).visibility === 'visible',
          hit: panel.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)),
          focused: document.activeElement?.id === 'retarget-input', retained: content() === panel,
        }
      }
      if (kind === 'popover') panel.querySelector('input').focus()
      const initial = snapshot()
      await frame()
      anchor.value = targets[1]
      wide.value = true
      await settle()
      const pending = snapshot()
      await place()
      const placed = snapshot()

      if (initialTracking === 'animation-frame') {
        await frame()
        anchor.value = targets[0]
        await settle()
        anchor.value = targets[2]
        await settle()
        const superseding = snapshot()
        await place()
        const latest = snapshot()
        await frame()
        anchor.value = targets[0]
        await settle()
        open.value = false
        await settle()
        await place()
        return { initial, pending, placed, superseding, latest, closed: panel.hidden, positioned }
      }

      targets[1].remove()
      await place()
      const detached = snapshot()
      host.before(targets[1])
      await place()
      const reattached = snapshot()
      tracking.value = 'animation-frame'
      await settle()
      const switching = snapshot()
      await place()
      const fallback = { ...snapshot(), anchorName: targets[1].style.getPropertyValue('anchor-name') }
      tracking.value = 'events'
      await settle()
      const native = snapshot()
      return { initial, pending, placed, detached, reattached, switching, fallback, native, positioned }
    } finally {
      reset()
      for (const target of targets) target.remove()
    }
  },
  events, writes, valueWrites, nativeMutations,
  inputFamilies: ['native','native-textarea','text','combo','text-uncontrolled','textarea','text-representation','combo-uncontrolled','number','quantity',
    'date','time','datetime','date-start','date-end','time-start','time-end','picker','tags','spin','editable','pin','color','treegrid','tabular-editor','tabular-filter',
    'tree-select','tree-select-uncontrolled','datetime-start','datetime-end'],
  async reference(id) {
    await this.field(id)
    const source=document.getElementById(id),reference=source.cloneNode(false);reference.id='native-reference'
    reset();document.body.append(reference)
  },
  async field(id) {
    if (['native','text','combo'].includes(id)) { await this.native(); this.reconfigure=this.changeItems; return }
    reset();events.length=0;writes.length=0
    const value=ref(''), config=ref({label:'Input'}), multiline=ref(false), tags=ref([]), treeNodes=ref([{id:'root',parentID:null}]);let render, grid, rangeDraft
    const update=next=>{value.value=next}, input=part=>h(part,{id})
    const compound=(Root,Input,props={})=>()=>h(Root,{...props,...config.value},{default:()=>input(Input)})
    const range=(Root,Start,End)=>()=>h(Root,config.value,{default:state=>{
      const start=id.endsWith('start');rangeDraft=start?state.startText:state.endText
      return [h(Start,{id:start?id:`${id}-start`}),h(End,{id:start?`${id}-end`:id})]
    }})
    if(id==='native-textarea')render=()=>h('textarea',{id})
    else if(id.startsWith('text')||id==='textarea') render=()=>h(TextField,{id,...config.value,
      ...(id==='text-uncontrolled'?{defaultValue:''}:{modelValue:value.value,'onUpdate:modelValue':update}),
      multiline:id==='textarea'||multiline.value})
    else if(id==='combo-uncontrolled') render=compound(ComboboxRoot,ComboboxInput,{items:[]})
    else if(id==='number') render=()=>h(NumberField,{id,...config.value,modelValue:value.value||null,'onUpdate:modelValue':update})
    else if(id==='quantity') render=compound(QuantityFieldRoot,QuantityFieldInput,{policies:createStandardQuantityPolicies('metre')})
    else if(['date','time','datetime'].includes(id)) render=()=>h({date:DateField,time:TimeField,datetime:DateTimeField}[id],{id,...config.value})
    else if(id.startsWith('datetime-')) render=range(DateTimeRangeFieldRoot,DateTimeRangeFieldStartInput,DateTimeRangeFieldEndInput)
    else if(id.startsWith('date-')) render=range(DateRangeFieldRoot,DateRangeFieldStartInput,DateRangeFieldEndInput)
    else if(id.startsWith('time-')) render=range(TimeRangeFieldRoot,TimeRangeFieldStartInput,TimeRangeFieldEndInput)
    else if(id==='picker') render=()=>h(DatePickerRoot,{position:false,referenceDate:{year:2026,month:10,day:25},...config.value},()=>[
      input(DatePickerInput),h(DatePickerTrigger),h(DatePickerContent,{},()=>h(DatePickerGrid)),
    ])
    else if(id==='tags') render=()=>h(TagsInputRoot,{...config.value,inputValue:value.value,'onUpdate:inputValue':update,
      modelValue:tags.value,'onUpdate:modelValue':next=>{tags.value=next}},{default:()=>input(TagsInputInput)})
    else if(id==='spin') render=compound(SpinButtonRoot,SpinButtonInput,{min:'-1000',max:'1000',defaultValue:'0',defaultDraft:''})
    else if(id==='color') render=compound(ColorPickerRoot,ColorPickerTextInput,{defaultDraft:''})
    else if(id==='pin') render=()=>h(PinInputRoot,{length:4,...config.value,modelValue:value.value,'onUpdate:modelValue':update},
      {default:()=>Array.from({length:4},(_,index)=>h(PinInputInput,{index,id:index===0?id:`pin-${index}`}))})
    else if(id==='editable') render=()=>h(EditableRoot,{...config.value,modelValue:value.value,'onUpdate:modelValue':update},
      {default:()=>[h(EditablePreview),input(EditableInput),h(EditableEditTrigger,{id:'activate-editor'},()=> 'Edit')]})
    else if(id==='treegrid') render=()=>h(TreeGridRoot,{...config.value,rows:[{id:'root',parentID:null,cells:['name']}],getCellValue:()=>value.value,
      setCellValue:(_id,next)=>update(next),defaultHighlightedValue:'name',defaultEditMode:'editing'},
      {default:()=>h(TreeGridRow,{value:'root'},{default:()=>h(TreeGridCell,{value:'name'},{default:()=>h(TreeGridEditor,{for:'name',id})})})})
    else if(id.startsWith('tree-select')) render=()=>h(TreeSelectRoot,{nodes:treeNodes.value,position:false,...config.value,
      ...(id==='tree-select'?{inputValue:value.value}:{defaultValue:['root'],selectedLabel:()=> 'Selected root'}),
      'onUpdate:inputValue':update},()=>[input(TreeSelectInput),h(TreeSelectContent),...(id==='tree-select-uncontrolled'?[h(TreeSelectValue)]:[])])
    else if(id.startsWith('tabular')) {
      app=createApp({setup(){
        const response=request=>({protocolVersion:1,requestID:request.requestID,sourceGeneration:request.sourceGeneration,queryRevision:request.queryRevision,
          expansionRevision:request.expansionRevision,viewRevision:1,access:request.access,matchingLeafCount:{kind:'known',value:1},visibleRowCount:{kind:'known',value:1},
          rows:[{kind:'leaf',id:'row',cells:{name:''}}],columnSchema:{revision:request.columnSchemaRevision,columns:[{id:'name',capabilities:['edit','filter']}],headers:[]},removedRowIDs:[]})
        grid=useDataGrid({source:async request=>response(request)});const request=grid.requestState.value.pendingRequest
        const admitted=grid.synchronizeView(response(request));if(!admitted.ok)throw Error(admitted.error.message)
        const parts=createDataGridComponents(grid)
        return ()=>h(parts.Provider,{},()=>h(parts.Root,{},()=>id==='tabular-filter'
          ?h(parts.FilterControl,{id,scope:'column',column:'name',predicate:'contains'})
          :h(parts.Cell,{rowID:'row',column:'name'},{default:()=>h(parts.Editor,{id,rowID:'row',column:'name'})})))
      }})
    }
    if(!app) { if(!render)throw Error(`Unknown native field ${id}`);app=createApp({render}) }
    app.mount(host);await settle()
    if(id==='editable') { host.querySelector('#activate-editor').click();await settle() }
    if(id==='tabular-editor') { const cell=host.querySelector('[data-part=cell]');cell.click();cell.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await settle() }
    const target=host.querySelector(`#${id}`)??host.querySelector('input:not([type=hidden]),textarea');if(target)target.id=id
    this.reconfigure=()=>{config.value={label:'Changed label'};if(id==='text-representation')multiline.value=true
      if(id.startsWith('tree-select'))treeNodes.value=[...treeNodes.value,{id:'extra',parentID:null}]}
    this.nativeState=()=>({value:value.value,tags:tags.value,rangeDraft})
  },
  async reorder() {
    reset(); const changes=[], lifecycle=[];let state
    app=createApp({render:()=>h(SequenceReorderRoot,{items:['a','b','c'],keyboardMode:'preview',
      'onUpdate:items':value=>changes.push(value),'onInteraction-change':value=>lifecycle.push(value)},
    {default:current=>{state=current;return current.items.map(value=>h(SequenceReorderItem,{value,key:value,id:`reorder-${value}`},()=>value))}})})
    app.mount(host);await settle()
    this.reorderState=()=>({items:state.items,interaction:state.interaction,preview:state.getPreviewState(),changes,lifecycle})
  },
  async reorderColumns() {
    reset()
    const lanes = ['todo', 'done']
    const order = shallowRef([...lanes.map(id => ({ id, parentID: null })), { id: 'card', parentID: 'todo' }])
    let behavior = 'accept'
    app = createApp({ render: () => h('div', [
      h('style', '.card-leave-active{transition:opacity 120ms}.card-leave-to{opacity:0}'),
      h('button', { id: 'outside-board' }, 'Outside board'),
      h(TreeReorderRoot, {
        id: 'reorder-board', layout: 'columns', label: 'Board', nodes: order.value, controlled: true, handleOnly: true,
        'onUpdate:nodes': nodes => {
          if (behavior === 'reject') return
          order.value = nodes
          if (behavior === 'exit') document.querySelector('#outside-board').focus()
        },
      }, ({ getChildren }) => lanes.map(id => h(TreeReorderDropTarget, { key: id, id: 'lane-' + id, parentID: id, label: id, style: 'min-height:30px' }, () =>
        h(TransitionGroup, { tag: 'div', name: 'card' }, () => {
          const children = getChildren(id)
          return children.length === 0 ? [h('p', { key: 'hint' }, 'Drop a card here')] : children.map(value =>
            h(TreeReorderItem, { key: value, value }, () => h(TreeReorderHandle, { label: 'Move card' }, () => 'Move card')))
        })))),
    ]) })
    app.mount(host)
    await settle()
    this.setReorderColumnBehavior = value => { behavior = value }
  },
  async reorderNested() {
    reset()
    const order = shallowRef([{ id: 'parent', parentID: null }, { id: 'leaf', parentID: null }])
    app = createApp({ render: () => h(TreeReorderRoot, {
      nodes: order.value, controlled: true, 'onUpdate:nodes': next => { order.value = next },
    }, ({ getChildren }) => {
      const group = parent => h(TransitionGroup, { tag: 'div', ...(parent !== null ? { role: 'group' } : {}) }, () =>
        getChildren(parent).map(id => h(TreeReorderItem, { key: id, value: id, 'data-parent-id': parent ?? 'root' }, () =>
          id === 'parent' ? [h('span', 'Parent'), group('parent')]
            : h(TreeReorderHandle, { label: 'Move leaf', id: 'move-leaf' }, () => 'Move'))))
      return group(null)
    }) })
    app.mount(host)
    await settle()
  },
  async native() {
    reset(); events.length = 0; writes.length = 0
    const text = ref(''), combo = ref(''), items = ref([{ id: 'a', label: '한글' }])
    app = createApp({ render: () => h('div', [
      h('input', { id: 'native' }),
      h(TextField, { id: 'text', modelValue: text.value, 'onUpdate:modelValue': next => { text.value = next } }),
      h(ComboboxRoot, { items: items.value, inputValue: combo.value, 'onUpdate:inputValue': next => { combo.value = next } }, { default: () => h(ComboboxInput, { id: 'combo' }) }),
    ]) })
    app.mount(host); await settle()
    this.models = () => ({ text: text.value, combo: combo.value })
    this.changeItems = () => { items.value = [...items.value, { id: 'b', label: '새 항목' }] }
  },
  async popups(portal, controlled) {
    reset()
    const parent = ref(false), child = ref(false)
    const props = (open, label) => ({ label, ...(controlled ? { open: open.value, 'onUpdate:open': next => { open.value = next } } : {}) })
    const panel = (name, children) => {
      const content = () => h(DialogContent, { 'data-probe-panel': name }, { default: children })
      return portal ? h(DialogPortal, {}, { default: content }) : content()
    }
    app = createApp({ render: () => h(DialogRoot, props(parent, 'Parent'), { default: () => [
      h(DialogTrigger, { id: 'parent-trigger' }, { default: () => 'Parent' }),
      panel('parent', () => [h(DialogClose, { id: 'parent-close' }, { default: () => 'Close parent' }),
        h(DialogRoot, props(child, 'Child'), { default: () => [
          h(DialogTrigger, { id: 'child-trigger' }, { default: () => 'Child' }),
          panel('child', () => h(DialogClose, { id: 'child-close' }, { default: () => 'Close child' })),
        ] }),
      ]),
    ] }) })
    app.mount(host); await settle()
  },
  async popoverTab(closeOnFocusLeave) {
    reset()
    app = createApp({ render: () => h('div', [
      h('input', { id: 'tab-before' }),
      h(PopoverRoot, { label: 'Tab order', closeOnFocusLeave }, { default: () => [
        h(PopoverTrigger, { id: 'tab-trigger' }, { default: () => 'Details' }),
        h(PopoverPortal, {}, { default: () => h(PopoverContent, { 'data-tab-panel': '' }, { default: () => [
          h('button', { id: 'tab-first', type: 'button' }, 'First'), h('button', { id: 'tab-last', type: 'button' }, 'Last'),
        ] }) }),
      ] }),
      h('input', { id: 'tab-after' }),
    ]) })
    app.mount(host); await settle()
  },
  // A portaled popup whose trigger sits in a scroller inside another scroller, between two inputs of the page.
  async popupMenu(kind, unmountOnExit) {
    reset()
    const ids = ['first', 'last'], nodes = ids.map(id => ({ id, parentID: null }))
    const rows = (Item, props) => ids.map(id => h(Item, { 'data-menu-probe': id, value: id, ...props }, () => id))
    const button = { as: 'button', type: 'button' }
    const { Root, Trigger, Content, collection, body } = {
      'menu-button': { Root: MenuButtonRoot, Trigger: MenuButtonTrigger, Content: MenuButtonContent, collection: { items: nodes },
        body: () => h(MenuButtonList, null, () => rows(ContextMenuItem, button)) },
      'context-menu': { Root: ContextMenuRoot, Trigger: ContextMenuTrigger, Content: ContextMenuContent, collection: { items: nodes },
        body: () => h(ContextMenuList, null, () => rows(ContextMenuItem, button)) },
      'select': { Root: SelectRoot, Trigger: SelectTrigger, Content: SelectContent, collection: { items: ids },
        body: () => h(SelectViewport, null, () => rows(SelectItem)) },
      'cascade-select': { Root: CascadeSelectRoot, Trigger: CascadeSelectTrigger, Content: CascadeSelectContent, collection: { nodes },
        body: () => h(CascadeSelectColumn, { depth: 0 }, () => rows(CascadeSelectItem)) },
      'combobox': { Root: ComboboxRoot, Trigger: ComboboxInput, Content: ComboboxContent, collection: { items: ids.map(id => ({ id, label: id })) },
        body: () => rows(ComboboxItem) },
      'tree-select': { Root: TreeSelectRoot, Trigger: TreeSelectInput, Content: TreeSelectContent, collection: { nodes },
        body: () => rows(TreeSelectItem) },
      'date-picker': { Root: DatePickerRoot, Trigger: DatePickerTrigger, Content: DatePickerContent, collection: { referenceDate: { year: 2026, month: 10, day: 1 } },
        body: () => h(DatePickerGrid, null, () => h('div', { role: 'row' }, ids.map((id, index) =>
          h(DatePickerCell, { 'data-menu-probe': id, key: id, value: { year: 2026, month: 10, day: index + 1 } }, () => id)))) },
      'time-picker': { Root: TimePickerRoot, Trigger: TimePickerTrigger, Content: TimePickerContent, collection: {},
        body: () => h(TimePickerColumn, { 'data-menu-probe': 'list', part: 'hour', label: 'Hours' }, () => ids.map((id, index) =>
          h(TimePickerItem, { 'data-menu-probe': id, key: id, value: index }, () => id))) },
    }[kind]
    const editable = kind === 'combobox' || kind === 'tree-select'
    const targets = ['one', 'two'].map(name => {
      const element = document.createElement('div')
      element.dataset.menuTarget = name
      return element
    })
    document.body.append(...targets)
    const target = shallowRef('[data-menu-target=one]'), reasons = []
    this.popupMenuProbe = {
      reasons,
      async move() { target.value = '[data-menu-target=two]'; await settle() },
      async scroll(name, top) {
        document.querySelector(`[data-menu-scroller=${name}]`).scrollTop = top
        await new Promise(resolve => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50))) })
      },
      sample() {
        const content = document.querySelector('[data-menu-content]'), trigger = document.querySelector('[data-menu-probe=trigger]')
        const focused = document.activeElement
        return {
          open: (trigger.dataset.state ?? trigger.getAttribute('aria-expanded')).replace('true', 'open') === 'open', mounted: content !== null,
          // The item the keyboard acts on: focused itself, or named by what holds focus.
          active: (document.getElementById(focused?.getAttribute('aria-activedescendant')) ?? focused)?.dataset.menuProbe,
          visible: content !== null && !content.hidden && getComputedStyle(content).visibility === 'visible',
          offset: content === null ? null : Math.round(content.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom),
          home: content?.closest('[data-menu-target]')?.dataset.menuTarget, focus: focused?.dataset.menuProbe,
        }
      },
    }
    const scroller = (name, height, children) => h('div', {
      'data-menu-scroller': name, tabindex: -1, style: { height: `${height}px`, width: '320px', overflow: 'auto', padding: '4px' },
    }, children)
    const spacer = () => h('div', { style: { height: '600px' } })
    app = createApp({ render: () => h('div', [
      h('input', { 'data-menu-probe': 'before' }),
      scroller('outer', 220, [scroller('inner', 160, [
        h(Root, {
          ...collection, label: 'Actions', unmountOnExit, side: 'bottom', align: 'start', avoidCollisions: false,
          onOpenChangeRequest: details => { if (!details.open) reasons.push(details.reason) },
        }, () => [
          h(Trigger, {
            'data-menu-probe': 'trigger', ...(editable ? {} : button),
            onContextmenu: event => { this.popupMenuProbe.pointer = [event.clientX, event.clientY] },
          }, editable ? undefined : () => 'Actions'),
          h(HostPortal, { to: target.value }, () => h(Content, { 'data-menu-content': '' }, body)),
        ]), spacer(),
      ]), spacer()]),
      h('input', { 'data-menu-probe': 'after' }),
    ]) })
    app.onUnmount(() => { for (const element of targets) element.remove() })
    app.mount(host); await settle()
  },
  // A combobox list placed at the caret of a field narrower than its text.
  async caretCombobox() {
    reset()
    app = createApp({ render: () => h('div', { style: { padding: '40px' } }, h(ComboboxRoot, {
      items: [{ id: 'first', label: 'first' }], label: 'Caret', anchorTo: 'caret', align: 'start', avoidCollisions: false,
    }, () => [
      h(ComboboxInput, { id: 'caret-input', style: { width: '160px', font: '16px monospace' } }),
      h(HostPortal, null, () => h(ComboboxContent, { id: 'caret-content' }, () => h(ComboboxItem, { value: 'first' }, () => 'first'))),
    ])) })
    app.mount(host); await settle()
  },
  caretState() {
    const input = document.getElementById('caret-input'), content = document.getElementById('caret-content')
    const field = input.getBoundingClientRect(), popup = content.getBoundingClientRect()
    return {
      visible: !content.hidden && getComputedStyle(content).visibility === 'visible',
      scrolled: input.scrollLeft > 0, left: popup.left - field.left, width: field.width, below: popup.top >= field.top,
    }
  },
  async toast() {
    reset()
    let state
    app = createApp({ render: () => h('div', [
      h('input', { id: 'toast-input', autocomplete: 'name' }),
      h(ToastProvider, null, { default: current => {
        state = current
        return h(ToastViewport, { id: 'toast-viewport' })
      } }),
    ]) })
    app.mount(host); await settle()
    const input = document.getElementById('toast-input')
    input.focus(); await settle()
    const before = state.toasts
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'key', { value: undefined })
    input.dispatchEvent(event); await settle()
    return { prevented: event.defaultPrevented, focused: document.activeElement.id,
      queueUnchanged: state.toasts === before, count: state.toasts.length }
  },
  async defects() {
    reset()
    const opener = document.createElement('button'), root = document.createElement('div')
    opener.id = 'opener'; host.append(opener, root); opener.focus()
    root.innerHTML = '<button disabled>Disabled</button><div hidden><button>Hidden</button></div><button id="visible">Visible</button>'
    const popup = createPopover({ root, defaultOpen: true, autoFocus: true, position: false })
    const initialFocus = document.activeElement.id
    popup.destroy(); host.replaceChildren()
    app = createApp({ render: () => h(NumberField, { modelValue: null, placeholder: 'Enter a number' }) })
    app.mount(host); await settle()
    const placeholder = host.querySelector('input').getAttribute('placeholder'); reset()
    const min = ref('0.5'), model = ref('4'), errors = []
    app = createApp({ render: () => h(SpinButtonRoot, { min: min.value, max: '1000', step: '0.01', modelValue: model.value }, { default: () => h(SpinButtonInput) }) })
    app.config.errorHandler = error => errors.push(error.message)
    app.mount(host); await settle()
    const input = host.querySelector('input'); input.focus(); input.setSelectionRange(1, 1)
    min.value = '0.16'; model.value = '0.16'; await settle()
    const spin = { errors: errors.slice(), text: input.value, focused: document.activeElement === input }
    // A value that the new bounds do not hold gives way to the nearest one.
    min.value = '2'; model.value = '0'; await settle()
    const moved = { errors: errors.slice(), text: input.value }
    // Bounds that make no range are refused, and the ones before them stay in place.
    min.value = '2000'; await settle()
    const rejected = { errors: errors.slice(), text: input.value }; reset()
    const keys = []
    for (const scenario of ['input', 'range', 'alt', 'prevented', 'root']) {
      const root = document.createElement('div'), input = document.createElement('input')
      if (scenario === 'range') input.type = 'range'; root.append(input); host.append(root)
      const carousel = createCarousel({ root, slides: ['a', 'b', 'c'], defaultValue: 'a' })
      const event = new KeyboardEvent('keydown', { key: scenario === 'range' ? 'End' : 'ArrowRight', altKey: scenario === 'alt', bubbles: true, cancelable: true })
      if (scenario === 'prevented') event.preventDefault();
      (scenario === 'root' ? root : input).dispatchEvent(event)
      keys.push({ scenario, value: carousel.getSnapshot().state.cursor.current })
      carousel.destroy(); root.remove()
    }
    return { initialFocus, placeholder, spin, moved, rejected, keys }
  },
  async retainedDrawer(compound) {
    reset()
    const open = ref(false), target = ref()
    const button = () => h('button', { id: 'retained-trigger', onClick: () => {
      target.value = document.activeElement; open.value = true
    } }, 'Open retained drawer')
    app = createApp({ render: () => h(DrawerRoot, {
      inline: !open.value, open: open.value, unmountOnExit: false,
      ...(!compound && target.value ? { restoreFocusTarget: target.value } : {}),
      'onUpdate:open': value => { open.value = value },
    }, { default: () => h(DrawerPortal, { disabled: !open.value }, {
      default: () => h(DrawerContent, { 'data-retained-panel': '' }, { default: () => [
        compound ? h(DrawerTrigger, { asChild: true }, { default: button }) : button(),
        h('input', { id: 'retained-input' }),
      ] }),
    }) }) })
    app.mount(host); await settle()
  },
  mediaGesture() {
    reset()
    const root = document.createElement('div'); root.style.cssText = 'width:400px;height:160px;touch-action:none'
    root.innerHTML = '<button id="media-button" type="button"><img id="media-image" alt="Open image" style="display:block;width:120px;height:80px" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></button><button id="media-ordinary" type="button">Ordinary action</button>'
    host.append(root)
    const stats = this.mediaStats = { activations: 0, ordinary: 0, starts: 0, moves: 0, ends: [] }
    root.querySelector('#media-button').onclick = () => { stats.activations++ }
    root.querySelector('#media-ordinary').onclick = () => { stats.ordinary++ }
    const result = connectMediaGesture({ element: root,
      admitPointer: input => !input.protectedOrigin || input.origin.closest('#media-button') !== null,
      onStart() { stats.starts++; return true }, onMove() { stats.moves++ }, onEnd(reason) { stats.ends.push(reason) },
    })
    if (!result.ok) throw new Error(result.error.message)
    media = result.value
  },
}
