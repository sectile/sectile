<script setup lang="ts">
import { ComboboxRoot, ComboboxInput, ComboboxContent, ComboboxItem, type ComboboxRootProps } from '@sectile/vue/combobox'
const props = defineProps<ComboboxRootProps>()
const inline: boolean | undefined = props.inline
void inline
</script>
<template>
  <ComboboxRoot :items="props.items" :disabled-items="props.disabledItems ?? []" inline :open="true" :item-id="id => 'option-' + id" @search="query => query.trim()">
    <ComboboxInput aria-label="Commands" aria-controls="commands-results" />
    <ComboboxContent id="commands-results"><ComboboxItem v-for="item in props.items" :key="item.id" :value="item.id">{{ item.label }}</ComboboxItem></ComboboxContent>
  </ComboboxRoot>
</template>
