<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import Example, { initialOrder, labels } from '../sources/data-table-reorder-columns.vue'

const order = ref([...initialOrder])

const example = useTemplateRef('example')

// The column menu can hide a column, so the toolbar lists them all to bring a hidden one back.
const columns = Object.entries(labels).map(([id, label]) => ({ id, label }))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularColumnVisibility v-if="example?.table" :controller="example.table" :columns />
    </template>
    <Example ref="example" v-model:order="order" />
    <template #footer>
      <output aria-live="polite">열 순서 {{ order.map(id => labels[id as keyof typeof labels]).join(' > ') }}</output>
    </template>
  </InternalExample>
</template>
