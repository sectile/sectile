<script setup lang="ts">
import {
  TagsInputInput,
  TagsInputRoot,
  type TagsInputRootProps,
} from '@sectile/vue/tags-input'
import { computed, mergeProps, ref, type SetupContext } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { useControlValue } from '../shared/control-model'
import { definedProps } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'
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
  maxTags?: number
  normalize?: (value: string) => string
  allowDuplicate?: boolean | undefined
}>(), { size: 'md', variant: 'outline', disabled: undefined, readonly: undefined, required: undefined, allowDuplicate: undefined })
const emit = defineEmits<{
  'update:modelValue': [value: readonly string[]]
  'update:inputValue': [value: string]
  paste: [added: readonly string[], skipped: readonly string[]]
}>()
defineSlots<{
  'tag-icon'?(state: { tag: string }): unknown
}>()

const policies = computed(() => definedProps({ maxTags: props.maxTags, normalize: props.normalize, allowDuplicate: props.allowDuplicate }))
const rootProps = computed(() => {
  const { size, variant, placeholder, reorderable, name, form, required, maxTags, normalize, allowDuplicate, ...nativeProps } = props
  return definedProps({
    ...nativeProps,
    removeLabel: nativeProps.removeLabel ?? ((tag: string) => `${tag} 삭제`),
  })
})
const notice = ref('')
const tags = useControlValue(() => props.modelValue, props.defaultValue ?? [], value => emit('update:modelValue', value))
const draft = useControlValue(() => props.inputValue, props.defaultInputValue ?? '', value => emit('update:inputValue', value))
const renderForm = useCompositeValueForm(props, {
  values: () => tags.value.value,
  focus: '[data-scope="tags-input"][data-part="input"]',
  requiredMessage: '태그를 하나 이상 추가하세요.',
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
  notice.value = skipped.length ? `${added.length}개를 추가하고 ${skipped.length}개를 제외했습니다.` : `${added.length}개 추가`
  emit('paste', added, skipped)
}

</script>

<template>
  <FormValue v-slot="bindings">
    <TagsInputRoot
      v-bind="mergeProps({ ...rootProps, ...bindings, ...$attrs, policies, disabled: bindings.disabled, readonly: bindings.readonly }, fieldRecipe({ layout: 'tags', size, appearance: variant }).root, inputHandlers)"
      v-slot="state"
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
        v-bind="chipHandlers"
      >
        <template v-if="$slots['tag-icon']" #icon="{ tag }">
          <slot name="tag-icon" :tag="tag" />
        </template>
      </UITagChips>
      <TagsInputInput
        :placeholder="placeholder ?? '태그 추가'"
        :aria-labelledby="$attrs['aria-labelledby'] ?? bindings['aria-labelledby']"
        :aria-describedby="$attrs['aria-describedby'] ?? bindings['aria-describedby']"
        :aria-invalid="$attrs['aria-invalid'] ?? bindings['aria-invalid']"
      />
      <span v-if="splitPaste" class="ui-tags-input__announcement" role="status">{{ notice }}</span>
    </TagsInputRoot>
  </FormValue>
</template>
