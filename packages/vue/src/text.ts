import {
  computed,
  defineComponent,
  getCurrentInstance,
  h,
  mergeProps,
  nextTick,
  onBeforeUnmount,
  shallowRef,
  watch,
  type PropType,
  type VNodeChild,
} from 'vue'
import { connectText, createTextController, createTextState, type TextEvent, type TextState } from '@sectile/dom/text'
import { useFormControlFlags, useNativeInputFormControl } from './form/control.js'
import { expect } from './internal/collection.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { useConnectedElements, useKeptFocus } from './internal/element-connection.js'
import { ownedText, type TextModelModifiers } from './internal/owned-text.js'
import { useNextTickTask } from './internal/scheduled-task.js'
import { captureNativeTextState } from './input/native-text-state.js'
import { findTextQuery, type TextSnapshot, type TextQuery, type TextQueryOptions } from '@sectile/core/text'
import { okResult, type Result } from '@sectile/core/result'

export interface TextFieldProps {
  readonly modelValue?: string | number
  readonly defaultValue?: string | number
  readonly modelModifiers?: TextFieldModelModifiers
  readonly disabled?: boolean
  readonly?: boolean
  readonly multiline?: boolean
  readonly type?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly placeholder?: string
  readonly autocomplete?: string
}

export interface TextFieldModelModifiers extends TextModelModifiers {
  readonly lazy?: boolean
}

export interface TextFieldExpose {
  /** Request an explicit empty-text commit; controlled parents retain acceptance. */
  clear(): boolean
  /** Read the current native draft; null while unavailable, unsettled or composing. */
  getTextSnapshot(): TextFieldSnapshot | null
  /** Project a bounded trigger query against the current issued native snapshot. */
  getTextQuery(options: TextFieldQueryOptions): Result<TextFieldQuery | null>
  /** Commit one plain-text replacement against this field's current issued snapshot. */
  replaceText(request: TextFieldReplacement): Promise<TextFieldEditResult>
}
declare const textFieldSnapshotBrand: unique symbol
export interface TextFieldSnapshot extends TextSnapshot { readonly [textFieldSnapshotBrand]: true }
export type TextFieldQueryOptions = TextQueryOptions
export interface TextFieldQuery extends TextQuery { readonly snapshot: TextFieldSnapshot }
export interface TextFieldReplacement {
  readonly snapshot: TextFieldSnapshot
  readonly startCodeUnitOffset: number
  readonly endCodeUnitOffset: number
  readonly text: string
}
export type TextFieldEditRejection = 'unavailable' | 'disabled' | 'readonly' | 'composing' | 'busy' | 'stale' | 'invalid' | 'refused'
export type TextFieldEditResult =
  | { readonly status: 'accepted'; readonly snapshot: TextFieldSnapshot }
  | { readonly status: 'rejected'; readonly reason: TextFieldEditRejection }

/** The actions of a field while it is there. */
interface TextFieldPort { field: TextFieldExpose | null }

function rejected(reason: TextFieldEditRejection): TextFieldEditResult { return Object.freeze({ status: 'rejected', reason }) }

/** The actions that a page may keep for longer than the field, which they do not hold. */
function textFieldActions(port: TextFieldPort): TextFieldExpose {
  return {
    clear: () => port.field?.clear() ?? false,
    getTextSnapshot: () => port.field?.getTextSnapshot() ?? null,
    getTextQuery: (options) => port.field?.getTextQuery(options) ?? okResult(null),
    replaceText: (request) => port.field?.replaceText(request) ?? Promise.resolve(rejected('unavailable')),
  }
}

const TextFieldImplementation = defineComponent({
  name: 'SectileTextField',
  inheritAttrs: false,
  props: {
    modelValue: { type: [String, Number], default: undefined },
    defaultValue: { type: [String, Number], default: '' },
    modelModifiers: {
      type: Object as PropType<TextFieldModelModifiers>,
      default: (): TextFieldModelModifiers => ({}),
    },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    multiline: { type: Boolean, default: false },
    type: { type: String, default: 'text' },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    placeholder: { type: String, default: undefined },
    autocomplete: { type: String as PropType<string>, default: undefined },
  },
  emits: {
    'update:modelValue': (_value: string | number): boolean => true,
    snapshotChange: (): boolean => true,
  },
  setup(props, { attrs, emit }) {
    const flags = useFormControlFlags(props), instance = getCurrentInstance()!
    const controlled = useControlledStateInvariant('TextField', 'modelValue', () => props.modelValue)
    const initialValue = String(controlled ? props.modelValue : props.defaultValue)
    const server = typeof window === 'undefined'
    const element = shallowRef<HTMLInputElement | HTMLTextAreaElement>()
    const interaction = () => ({ disabled: flags.value.disabled, readOnly: flags.value.readonly })

    // The field keeps the text as a person edits it. Its owner is told of the text, and answers for what then stands
    // there, so neither a slow answer nor the wait of a lazy model takes anything from an edit in between.
    const controller = expect(createTextController({
      ...interaction(), defaultValue: createTextState(initialValue), onValueChange: ({ value }) => { hear(value) },
    }))
    const state = shallowRef(controller.getSnapshot().state)
    controller.follow(() => { state.value = controller.getSnapshot().state })

    /** The text that the owner knows, since it was told of it or holds it. */
    let told = state.value.snapshot.text
    /** What the owner agreed to last. The field returns to it, the caret included, when the owner refuses an edit. */
    let agreed = state.value
    /** Whether what the owner holds is still to be shown: it was told of a text, or gave one during a composition. */
    let unanswered = false
    const owned = ownedText(() => props.modelValue, () => props.modelModifiers, () => element.value)
    let frame: TextFieldSnapshot | null = null
    let edits = 0, replacing = false, resetting = false

    const notification = useNextTickTask(() => { if (connected.current() !== undefined) emit('snapshotChange') })
    const notify = (): void => {
      frame = null
      if (instance.vnode.props?.['onSnapshotChange']) notification.schedule()
    }
    const answer = useNextTickTask(() => { take() })

    const connected = useConnectedElements(() => element.value, (input) => {
      // An input method does not go on in another element.
      if (state.value.composition !== null) controller.handleEvent({ type: 'composition-commit' })
      const { value: before } = state, known = told === before.snapshot.text
      const connection = connectText({ controller, element: input })
      // That the element holds a line break in its own way is no news for the owner.
      if (known) told = state.value.snapshot.text
      if (agreed === before) agreed = state.value
      notify()
      return connection
    })
    useKeptFocus(element, () => { element.value?.focus({ preventScroll: true }) })

    /** Tells the owner of a text that it does not know yet. */
    const tell = (): void => {
      const { text } = state.value.snapshot
      if (text === told) return
      told = text
      unanswered = controlled
      emit('update:modelValue', text)
    }
    /** Hears of every edit, also of where the caret is and of what an input method composes. */
    function hear(next: TextState): void {
      if (resetting) return
      edits += 1
      if (next.composition === null) {
        if (next.snapshot.text === agreed.snapshot.text) agreed = next
        if (props.modelModifiers.lazy !== true) tell()
        if (unanswered) answer.schedule()
      }
      notify()
    }
    /** Shows what the owner holds. A text in composition stays until the input method is done with it. */
    function take(): void {
      answer.cancel()
      if (!controlled || props.modelValue === undefined) return
      const { value: current } = state, waited = unanswered
      unanswered = current.composition !== null
      if (unanswered) return
      const held = createTextState(owned.show(current.snapshot.text), element.value, current)
      const next = held !== current && held.snapshot.text === agreed.snapshot.text ? agreed : held
      if (next !== current) expect(controller.configure(interaction(), { value: next }))
      agreed = state.value
      told = agreed.snapshot.text
      if (waited || next !== current) notify()
    }
    watch(() => props.modelValue, take)
    watch([() => flags.value.disabled, () => flags.value.readonly], () => {
      expect((connected.current() ?? controller).configure(interaction()))
    })

    const commit = (): void => {
      owned.finish()
      tell()
      answer.schedule()
    }
    const edit = (event: TextEvent): boolean => {
      if (connected.current()?.handleEvent(event) !== true) return false
      tell()
      if (unanswered) answer.schedule()
      return true
    }

    // The element of another kind waits for an input method, which may begin the next syllable in the task in which one
    // ends, and for a text that fits in one line.
    const writing = shallowRef(false)
    watch(() => state.value.composition !== null, (active, _before, onCleanup) => {
      if (active) { writing.value = true; return }
      const timer = setTimeout(() => { writing.value = false })
      onCleanup(() => { clearTimeout(timer) })
    }, { flush: 'sync' })
    const multiline = computed<boolean>((shown = props.multiline) =>
      props.multiline === shown || writing.value || !props.multiline && /[\r\n]/u.test(state.value.snapshot.text) ? shown : props.multiline)

    const participation = useNativeInputFormControl(element, {
      reset: () => {
        const text = controlled && props.modelValue !== undefined ? String(props.modelValue) : initialValue
        // The browser wrote to the element as well, and may have ended a composition in it. What was composed is gone,
        // so nobody hears of it.
        resetting = true
        try { connected.reconnect() } finally { resetting = false }
        expect((connected.current() ?? controller).configure(interaction(), { value: createTextState(text, element.value) }))
        agreed = state.value
        told = agreed.snapshot.text
        unanswered = false
        notify()
      },
    })

    const read = (): TextFieldSnapshot | null => {
      const input = element.value, { snapshot, composition } = state.value
      if (connected.current() === undefined || input === undefined || composition !== null || unanswered || input.value !== snapshot.text) return null
      const { startCodeUnitOffset: start, endCodeUnitOffset: end, direction } = snapshot.selection
      if (input.selectionStart !== start || input.selectionEnd !== end
        || start !== end && (input.selectionDirection === 'backward') !== (direction === 'backward')) return null
      return frame ??= Object.freeze({ text: snapshot.text, selection: snapshot.selection }) as TextFieldSnapshot
    }
    const port: TextFieldPort = { field: {
      clear: () => {
        const input = element.value, { snapshot: { text }, composition } = state.value
        if (replacing || composition !== null || text.length === 0) return false
        // The browser tells only later of a caret that a script moved.
        if (input?.value === text && agreed.snapshot.text === text) agreed = captureNativeTextState(input, text)
        return edit({
          type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: text.length, text: '',
          selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 },
        })
      },
      getTextSnapshot: read,
      getTextQuery: (options) => {
        const snapshot = read()
        if (snapshot === null) return okResult(null)
        const query = findTextQuery(state.value, options)
        return !query.ok || query.value === null ? query as Result<null> : okResult(Object.freeze({ ...query.value, snapshot }))
      },
      replaceText: async (request) => {
        if (typeof request !== 'object' || request === null) return rejected('invalid')
        const { snapshot, startCodeUnitOffset, endCodeUnitOffset, text } = request
        if (typeof text !== 'string' || typeof startCodeUnitOffset !== 'number' || typeof endCodeUnitOffset !== 'number') return rejected('invalid')
        const connection = connected.current()
        if (connection === undefined) return rejected('unavailable')
        if (flags.value.disabled) return rejected('disabled')
        if (flags.value.readonly) return rejected('readonly')
        if (state.value.composition !== null) return rejected('composing')
        if (replacing) return rejected('busy')
        const issued = read()
        if (issued === null || issued !== snapshot) return rejected('stale')
        const caret = startCodeUnitOffset + text.length
        const replaced = issued.text.slice(0, startCodeUnitOffset) + text + issued.text.slice(endCodeUnitOffset)
        replacing = true
        try {
          const heard = edit({
            type: 'replace', startCodeUnitOffset, endCodeUnitOffset, text,
            selection: { anchorCodeUnitOffset: caret, focusCodeUnitOffset: caret },
          })
          if (connected.current() === undefined) return rejected('unavailable')
          if (!heard) return rejected('invalid')
          if (state.value.snapshot.text !== replaced) return rejected('stale')
          const count = edits
          await nextTick()
          if (connected.current() === undefined) return rejected('unavailable')
          if (connected.current() !== connection || edits !== count || flags.value.disabled || flags.value.readonly) return rejected('stale')
          const committed = read()
          if (committed === null) return rejected('stale')
          return committed.text === replaced ? Object.freeze({ status: 'accepted', snapshot: committed }) : rejected('refused')
        } finally { replacing = false }
      },
    } }
    onBeforeUnmount(() => { port.field = null })
    // `expose` would hide the props, which a page may read on the instance.
    for (const [name, value] of Object.entries(textFieldActions(port))) {
      Object.defineProperty(instance.proxy!, name, { configurable: true, value })
    }

    const setElement = (node: unknown): void => { element.value = (node ?? undefined) as typeof element.value }
    return (): VNodeChild => h(multiline.value ? 'textarea' : 'input', mergeProps(
      attrs,
      {
        ref: setElement,
        ...(!multiline.value ? { type: props.type } : {}),
        ...(server ? { value: initialValue } : { defaultValue: initialValue }),
        disabled: flags.value.disabled,
        readonly: flags.value.readonly,
        required: flags.value.required,
        name: props.name,
        form: props.form,
        placeholder: props.placeholder,
        autocomplete: props.autocomplete,
        onChange: commit,
        'data-scope': 'text',
        'data-part': 'input',
        'data-disabled': flags.value.disabled ? '' : undefined,
        'data-readonly': flags.value.readonly ? '' : undefined,
      },
      participation.controlProps.value,
    ))
  },
})

type TextFieldComponent = typeof TextFieldImplementation & {
  new(): InstanceType<typeof TextFieldImplementation> & TextFieldExpose
}
export const TextField: TextFieldComponent = TextFieldImplementation as TextFieldComponent

export type TextFieldValueChangeHandler = (value: string | number) => void
export type TextFieldSnapshotChangeHandler = () => void
