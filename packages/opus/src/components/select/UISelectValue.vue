<script setup lang="ts">
import { SelectValue } from '@sectile/vue/select'
import { computed } from 'vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { defineRecipe } from '../shared/recipe-variants'
import { useSelectContext, type SelectOption } from './select.context'

defineSlots<{ default?(state: { value: string | null; option: SelectOption | undefined }): unknown }>()

const selectValueRecipe = defineRecipe({
  slots: { root: { class: 'opus-select-value' } },
  variants: { content: { icons: { root: { 'data-option-icons': 'true' } } } },
})

const { uid, options, placeholder, textValue } = useSelectContext()
const hasIcons = computed(() => options.value.some(option => option.icon))
const optionFor = (value: string | null) => options.value.find(option => option.value === value)
</script>

<template>
  <SelectValue
    :id="`${uid}-value`"
    v-bind="selectValueRecipe({ content: hasIcons ? 'icons' : undefined }).root"
    :placeholder="placeholder"
  >
    <template v-if="$slots['default'] || hasIcons" #default="{ value }">
      <slot :value="value" :option="optionFor(value)">
        <UIItemIcon :icon="optionFor(value)?.icon" />
        <span>{{ value === null ? placeholder : textValue(value) }}</span>
      </slot>
    </template>
  </SelectValue>
</template>

<style scoped>
.opus-select-value {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.opus-select-value[data-option-icons] {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
}

.opus-select-value[data-placeholder] {
  color: var(--opus-color-placeholder);
}
</style>
