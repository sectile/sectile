<script setup lang="ts">
import {
  TagsInputInput,
  TagsInputRoot,
  type TagsInputRootProps,
} from '@sectile/vue/tags-input'
import { computed, mergeProps, nextTick, ref, watch, type SetupContext } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { useControlValue } from '../shared/control-model'
import { definedProps } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'
import { useMessages } from '../shared/opus.messages'
import { tagsInputMessages } from './tags-input.messages'
import UITagChips from './UITagChips.vue'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })
const props = withDefaults(defineProps<Omit<TagsInputRootProps, 'asChild' | 'policies' | 'disabled' | 'readonly' | 'required'> & {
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
  paste: [added: readonly string[], skipped: readonly string[]]
}>()
defineSlots<{
  'tag-icon'?(state: { tag: string }): unknown
}>()

const messages = useMessages('tagsInput', tagsInputMessages)
const policies = computed(() => definedProps({ maxTags: props.maxTags, normalize: props.normalize, allowDuplicate: props.allowDuplicate }))
const rootProps = computed(() => {
  const { size, variant, placeholder, reorderable, overflow, name, form, required, maxTags, normalize, allowDuplicate, ...nativeProps } = props
  return definedProps({
    ...nativeProps,
    removeLabel: nativeProps.removeLabel ?? messages.value.remove,
  })
})
const notice = ref('')
const tags = useControlValue(() => props.modelValue, props.defaultValue ?? [], value => emit('update:modelValue', value))
// The limit itself is the headless policy's; this only draws the input as closed once no tag fits.
const full = computed(() => props.maxTags !== undefined && tags.value.value.length >= props.maxTags)
const rootRef = ref<{ $el?: Element | null } | null>(null)

// Typing or pasting past the limit is refused with a short nudge of the field instead of any text.
const limitHit = ref(false)
function refuse(event: Event) {
  if (!full.value) return
  event.preventDefault()
  limitHit.value = false
  void nextTick(() => { limitHit.value = true })
}

// A single row grows to the right, so the new tag and the input follow it into view.
watch(() => tags.value.value.length, async (count, previous) => {
  if (props.overflow !== 'scroll' || count <= previous) return
  await nextTick()
  const element = rootRef.value?.$el
  if (element instanceof HTMLElement) element.scrollLeft = element.scrollWidth
})
const draft = useControlValue(() => props.inputValue, props.defaultInputValue ?? '', value => emit('update:inputValue', value))
const renderForm = useCompositeValueForm(props, {
  values: () => tags.value.value,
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

function paste(added: readonly string[], skipped: readonly string[]) {
  notice.value = messages.value.pasted(added.length, skipped.length)
  emit('paste', added, skipped)
}

</script>

<template>
  <FormValue v-slot="bindings">
    <TagsInputRoot
      ref="rootRef"
      v-bind="mergeProps({ ...rootProps, ...bindings, ...$attrs, policies, disabled: bindings.disabled, readonly: bindings.readonly }, fieldRecipe({ layout: 'tags', size, appearance: variant }).root, inputHandlers)"
      v-slot="state"
      :data-overflow="overflow"
      :data-full="full || undefined"
      :data-limit-hit="limitHit || undefined"
      @animationend="(event: AnimationEvent) => event.target === event.currentTarget && (limitHit = false)"
      :as-child="false"
      :model-value="tags.value.value"
      :input-value="draft.value.value"
      @update:input-value="draft.set"
      @paste="paste"
    >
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
        :aria-describedby="$attrs['aria-describedby'] ?? bindings['aria-describedby']"
        :aria-invalid="$attrs['aria-invalid'] ?? bindings['aria-invalid']"
        :aria-disabled="full || undefined"
        @beforeinput="refuse"
        @paste="refuse"
      />
      <span v-if="splitPaste" class="opus-tags-input__announcement" role="status">{{ notice }}</span>
    </TagsInputRoot>
  </FormValue>
</template>
