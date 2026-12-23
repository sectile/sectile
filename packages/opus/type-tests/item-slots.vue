<script setup lang="ts">
import { ref } from 'vue'
import { CheckboxTree, TreeSelect, TreeView } from '@sectile/opus/hierarchical'
import { Select } from '@sectile/opus/select'
import { Transfer } from '@sectile/opus/selection'

const files = [{ id: 'orders', parentID: null, label: 'Orders', bytes: 2048 }]
const people = ref([
  { id: 'all', parentID: null as string | null, email: '' },
  { id: 'team', parentID: null as string | null, email: '' },
  { id: 'kim', parentID: 'all' as string | null, email: 'kim@example.com' },
])
const states = [{ value: 'ready', label: 'Ready', color: 'green' }]
const state = ref<string | null>(null)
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
  <Transfer v-model:nodes="people" sourceID="all" targetID="team">
    <template #item="{ node, selected, disabled }">{{ node.email.trim() }} {{ [selected, disabled] satisfies boolean[] }}</template>
  </Transfer>
  <Select v-model="state" :options="states" label="State">
    <template #value="{ option }">{{ option?.color.trim() }}</template>
    <template #option-leading="{ option, selected, disabled }">{{ option.color.trim() }} {{ [selected, disabled] satisfies boolean[] }}</template>
  </Select>
  <!-- @vue-expect-error A node still needs an id. -->
  <TreeView :nodes="[{ parentID: null }]" label="Files" />
</template>
