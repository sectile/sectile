<script setup lang="ts">
import { shallowRef } from 'vue'
import { TransferRoot, TransferList, TransferItem, TransferMove, type TransferMovedItems } from '@sectile/vue/transfer'
const nodes = [{ id: 'available', parentID: null }, { id: 'assigned', parentID: null }, { id: 'item', parentID: 'available' }] as const
interface Person { readonly id: 'available' | 'assigned' | 'item'; readonly parentID: 'available' | 'assigned' | null; readonly email: string }
const people = shallowRef<readonly Person[]>([{ id: 'available', parentID: null, email: '' }, { id: 'assigned', parentID: null, email: '' }])
const count = (values: readonly ('available' | 'assigned' | 'item')[]): number => values.length
const moved = ({ ids }: TransferMovedItems<'available' | 'assigned' | 'item'>): number => ids.length
</script>
<template>
  <TransferRoot :nodes="nodes" source-id="available" target-id="assigned" :text-value="id => id" :typeahead="{ timeoutMs: 500 }" @move="moved">
    <template #default="state">
      {{ count(state.targetItems) }}
      <TransferList side="source" label="Available">
        <TransferItem v-for="id in state.sourceItems" :key="id" :value="id" />
      </TransferList>
      <TransferMove from="source">Assign selected</TransferMove>
      <TransferList side="target" label="Assigned">
        <TransferItem v-for="id in state.targetItems" :key="id" :value="id" />
      </TransferList>
    </template>
  </TransferRoot>
  <TransferRoot v-model:nodes="people" source-id="available" target-id="assigned" @move="move => move.nodes.map(node => node.email.length)">
    <template #default="state">{{ state.nodes.map(node => node.email.length) }}</template>
  </TransferRoot>
  <!-- @vue-expect-error Pane values cannot widen the source node domain. -->
  <TransferRoot :nodes="nodes" source-id="available" target-id="assigned" :source-value="['missing']" />
</template>
