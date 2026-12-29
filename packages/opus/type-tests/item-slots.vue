<script setup lang="ts">
import { ref } from 'vue'
import { CheckboxTree, TreeSelect, TreeView } from '@sectile/opus/hierarchical'
import { TreeReorder } from '@sectile/opus/reorder'
import { Select } from '@sectile/opus/select'
import { Listbox, Transfer } from '@sectile/opus/selection'

const files = [{ id: 'orders', parentID: null, label: 'Orders', bytes: 2048 }]
const people = ref([
  { id: 'all', parentID: null as string | null, email: '' },
  { id: 'team', parentID: null as string | null, email: '' },
  { id: 'kim', parentID: 'all' as string | null, email: 'kim@example.com' },
])
const states = [{ value: 'ready', label: 'Ready', color: 'green' }]
const state = ref<string | null>(null)
const events = [{ value: 'saved', label: 'Saved', at: 941 }]
</script>

<template>
  <TreeView :nodes="files" label="Files">
    <template #item="{ node, selected, disabled, expanded }">{{ node.bytes.toFixed() }} {{ [selected, disabled, expanded] satisfies boolean[] }}</template>
  </TreeView>
  <CheckboxTree :nodes="files" label="Files">
    <template #item="{ node, checked }">{{ node.bytes.toFixed() }} {{ checked === 'mixed' }}</template>
  </CheckboxTree>
  <TreeSelect :nodes="files" label="File">
    <template #item="{ node, selected }">{{ node.bytes.toFixed() }} {{ selected satisfies boolean }}</template>
  </TreeSelect>
  <TreeReorder v-model:nodes="people">
    <template #default="{ nodes }">{{ nodes.map(node => node.email.trim()) }}</template>
  </TreeReorder>
  <Transfer v-model:nodes="people" source-id="all" target-id="team">
    <template #item="{ node, selected, disabled }">{{ node.email.trim() }} {{ [selected, disabled] satisfies boolean[] }}</template>
  </Transfer>
  <Select v-model="state" :options="states" label="State">
    <template #value="{ option }">{{ option?.color.trim() }}</template>
    <template #option-leading="{ option, selected, disabled }">{{ option.color.trim() }} {{ [selected, disabled] satisfies boolean[] }}</template>
  </Select>
  <Listbox :model-value="null" :options="events" label="Events" selection-mode="single" @update:highlighted-value="value => value?.trim()">
    <template #option="{ option, selected, disabled }">{{ option.at.toFixed() }} {{ [selected, disabled] satisfies boolean[] }}</template>
  </Listbox>
  <Listbox :options="events" label="Events">
    <template #option="{ option }">
      <!-- @vue-expect-error An option has only the fields it was given. -->
      {{ option.color }}
    </template>
  </Listbox>
  <!-- @vue-expect-error An option still needs a label. -->
  <Listbox :options="[{ value: 'saved' }]" label="Events" />
  <!-- @vue-expect-error A node still needs an id. -->
  <TreeView :nodes="[{ parentID: null }]" label="Files" />
</template>
