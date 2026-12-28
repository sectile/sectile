<script setup lang="ts">
import {
  TagsInputInput,
  TagsInputRoot,
  type TagsInputChange,
  type TagsInputRootProps,
} from '@sectile/vue/tags-input'
import { computed, mergeProps, nextTick, ref, useTemplateRef, watch, type SetupContext } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { useControlValue } from '../shared/control-model'
import { definedProps } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIControlEdge from '../shared/UIControlEdge.vue'
import { useCompositeValueForm } from '../form/composite-value'
import { useNudge } from '../shared/nudge'
import { useMessages } from '../shared/opus.messages'
import { tagsInputMessages } from './tags-input.messages'
import UITagChips from './UITagChips.vue'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })
const props = withDefaults(defineProps<Omit<TagsInputRootProps, 'asChild' | 'policies' | 'disabled' | 'readonly' | 'required'> & ControlEdgeProps & {
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  size?: ControlSize
  variant?: 'outline' | 'soft'
  placeholder?: string
  reorderable?: boolean
  /** How tags past one row are shown: `wrap` onto more rows, or `scroll` along a single row. */
  overflow?: 'wrap' | 'scroll'
  maxTags?: number
  normalize?: (value: string) => string
  allowDuplicate?: boolean | undefined
}>(), { size: 'md', variant: 'outline', overflow: 'wrap', disabled: undefined, readonly: undefined, required: undefined, allowDuplicate: undefined })
const emit = defineEmits<{
  'update:modelValue': [value: readonly string[]]
  'update:inputValue': [value: string]
  announce: [change: TagsInputChange]
}>()
defineSlots<ControlEdgeSlots & {
  'tag-icon'?(state: { tag: string }): unknown
}>()

const messages = useMessages('tagsInput', tagsInputMessages)
const policies = computed(() => definedProps({ maxTags: props.maxTags, normalize: props.normalize, allowDuplicate: props.allowDuplicate }))
const rootProps = computed(() => {
  const {
    size, variant, placeholder, reorderable, overflow, name, form, required, maxTags, normalize, allowDuplicate, icon, trailingIcon, ...nativeProps
  } = props
  return definedProps({
    ...nativeProps,
    removeLabel: nativeProps.removeLabel ?? messages.value.remove,
  })
})
const notice = ref('')
const tags = useControlValue(() => props.modelValue, props.defaultValue ?? [], value => emit('update:modelValue', value))
// The limit itself is the headless policy's; this only draws the input as closed once no tag fits.
const full = computed(() => props.maxTags !== undefined && tags.value.value.length >= props.maxTags)
const body = useTemplateRef<HTMLElement>('body')

// Typing or pasting past the limit is refused with a short nudge of the field instead of any text. A text that is
// already there can still be deleted, cut or undone.
const { nudge, attributes: nudgeAttributes } = useNudge()
function refuse(event: Event) {
  if (!full.value || ('inputType' in event && !String(event.inputType).startsWith('insert'))) return
  event.preventDefault()
  nudge()
}

// A single row grows to the right, so the new tag and the input follow it into view.
watch(() => tags.value.value.length, async (count, previous) => {
  if (props.overflow !== 'scroll' || count <= previous) return
  await nextTick()
  if (body.value) body.value.scrollLeft = body.value.scrollWidth
})
const draft = useControlValue(() => props.inputValue, props.defaultInputValue ?? '', value => emit('update:inputValue', value))
const renderForm = useCompositeValueForm(props, {
  values: () => tags.value.value,
  multiple: true,
  focus: '[data-scope="tags-input"][data-part="input"]',
  get requiredMessage() { return messages.value.required },
  reset() {
    tags.reset()
    draft.reset()
    notice.value = ''
  },
})
function FormValue(_: unknown, { slots }: SetupContext) {
  return renderForm(bindings => slots['default']?.(bindings)[0])
}

function updateValue(value: readonly string[]) {
  notice.value = ''
  tags.set(value)
}

const inputHandlers = defineComponentHandlers(TagsInputRoot, { 'update:modelValue': updateValue })
const chipHandlers = defineComponentHandlers(UITagChips, { reorder: updateValue })

/** The tags that are not among `others`, where the same text may stand several times. */
function beyond(list: readonly string[], others: readonly string[]) {
  const rest = [...others]
  return list.filter((tag) => {
    const place = rest.indexOf(tag)
    if (place !== -1) rest.splice(place, 1)
    return place === -1
  })
}

/** Says what became of the tags, once their owner has decided on the change. */
async function announce(change: TagsInputChange) {
  const before = tags.value.value
  notice.value = ''
  emit('announce', change)
  await nextTick()
  const now = tags.value.value
  notice.value = messages.value.changed({ added: beyond(now, before), removed: beyond(before, now), skipped: change.skipped })
}
</script>

<template>
  <FormValue v-slot="bindings">
    <TagsInputRoot
      v-bind="mergeProps(rootProps, $attrs, bindings, { policies, label: label ?? $attrs['aria-label'] }, fieldRecipe({ layout: 'tags', size, appearance: variant }).root, inputHandlers, nudgeAttributes())"
      v-slot="state"
      :data-overflow="overflow"
      :data-full="full || undefined"
      :data-draft="draft.value.value !== '' || undefined"
      :as-child="false"
      :model-value="tags.value.value"
      :input-value="draft.value.value"
      @update:input-value="draft.set"
      @announce="announce"
    >
      <UIControlEdge v-if="icon || $slots['leading']" side="start" :icon="icon"><slot name="leading" /></UIControlEdge>
      <div ref="body" class="opus-tags-input__body">
        <UITagChips
          :value="state.value"
          :readonly="state.readonly"
          :reorderable="!!reorderable && !state.readonly && !state.disabled && state.value.length > 1"
          :overflow="overflow"
          v-bind="chipHandlers"
        >
          <template v-if="$slots['tag-icon']" #icon="{ tag }">
            <slot name="tag-icon" :tag="tag" />
          </template>
        </UITagChips>
        <TagsInputInput
          :placeholder="placeholder ?? messages.placeholder"
          :aria-labelledby="$attrs['aria-labelledby'] ?? bindings['aria-labelledby']"
          :aria-describedby="bindings['aria-describedby'] ?? $attrs['aria-describedby']"
          :aria-invalid="$attrs['aria-invalid'] ?? bindings['aria-invalid']"
          :aria-disabled="(full && draft.value.value === '') || undefined"
          @beforeinput="refuse"
          @paste="refuse"
        />
      </div>
      <UIControlEdge v-if="trailingIcon || $slots['trailing']" side="end" :icon="trailingIcon"><slot name="trailing" /></UIControlEdge>
      <span class="opus-tags-input__announcement" role="status">{{ notice }}</span>
    </TagsInputRoot>
  </FormValue>
</template>
