<script setup lang="ts">
import { onScopeDispose, ref, shallowRef, toValue, watch } from 'vue'
import { useActionBinding, type ActionBinding } from './action-binding'
import type { CopyToClipboardStatusChange } from './host-transition.contracts'

const props = withDefaults(defineProps<{
  value: string | (() => string | null | undefined)
  copiedDuration?: number
  /** Use a host-supplied writer in place of the browser clipboard. Without one, a page that has no Clipboard API copies through a selection. */
  writeText?: (text: string) => void | Promise<void>
}>(), { copiedDuration: 1500 })

const emit = defineEmits<{ statusChange: [change: CopyToClipboardStatusChange] }>()

type Status = CopyToClipboardStatusChange['current']
const status = ref<Status>('idle')
const error = shallowRef<unknown>()
let revision = 0
let timer: ReturnType<typeof setTimeout> | undefined

defineSlots<{
  default(state: { copy(): Promise<boolean>; status: Status; pending: boolean; copied: boolean; error: unknown; action: ActionBinding }): unknown
}>()

function setStatus(current: Status, reason: CopyToClipboardStatusChange['reason'], cause?: unknown) {
  const previous = status.value
  error.value = cause
  status.value = current
  if (current !== previous) {
    emit('statusChange', { previous, current, reason, ...(current === 'failed' && { detail: { error: cause } }) })
  }
}

function reset(reason: 'expired' | 'value-change') {
  revision++
  clearTimeout(timer)
  setStatus('idle', reason)
}

/**
 * The Clipboard API exists only on a secure page, so a page served over plain HTTP, such as a development server
 * opened by address, has none. Copy through a selection instead. This must run in the click's own stack, before any
 * await, which is where `copy` calls it.
 */
function copyBySelection(text: string) {
  const doc = globalThis.document
  if (typeof doc?.execCommand !== 'function') throw new Error('Clipboard writing is unavailable.')
  const active = doc.activeElement as HTMLElement | null
  const field = doc.createElement('textarea')
  field.value = text
  field.readOnly = true
  field.setAttribute('aria-hidden', 'true')
  field.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none'
  // Beside the focused element, so a modal that makes the rest of the page inert still allows the selection. With
  // nothing focused the active element is the body, and the field goes inside it.
  const host = active && active !== doc.body && active !== doc.documentElement ? active.parentElement ?? doc.body : doc.body
  // Selecting the field replaces the reader's own selection, which comes back afterwards.
  const selection = doc.getSelection?.() ?? null
  const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index)) : []
  host.append(field)
  try {
    field.select()
    field.setSelectionRange(0, text.length)
    if (!doc.execCommand('copy')) throw new Error('Clipboard writing is unavailable.')
  } finally {
    field.remove()
    active?.focus?.({ preventScroll: true })
    if (selection && ranges.length) {
      selection.removeAllRanges()
      for (const range of ranges) selection.addRange(range)
    }
  }
}

async function copy() {
  if (status.value === 'pending') return false
  clearTimeout(timer)
  const attempt = ++revision
  setStatus('pending', 'copy')
  try {
    if (attempt !== revision) return false
    const text = toValue(props.value)
    if (text == null) throw new Error('No text is available to copy.')
    if (props.writeText) {
      await props.writeText(text)
    } else {
      const clipboard = globalThis.navigator?.clipboard
      if (clipboard?.writeText) await clipboard.writeText(text)
      else copyBySelection(text)
    }
    if (attempt !== revision) return false
    timer = setTimeout(() => reset('expired'), props.copiedDuration)
    setStatus('copied', 'copied')
    return true
  } catch (cause) {
    if (attempt === revision) setStatus('failed', 'failed', cause)
    return false
  }
}

// A function written in a template is another function at every render, which says nothing about the text it returns.
watch(() => typeof props.value === 'function' ? undefined : props.value, () => reset('value-change'), { flush: 'sync' })
onScopeDispose(() => { revision++; clearTimeout(timer) })
const action = useActionBinding({
  pending: () => status.value === 'pending',
  canInvoke: () => status.value !== 'pending',
  invoke: copy,
})
</script>

<template>
  <slot :copy="copy" :status="status" :pending="status === 'pending'" :copied="status === 'copied'" :error="error" :action="action" />
</template>
