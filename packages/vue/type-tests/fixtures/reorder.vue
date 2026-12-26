<script setup lang="ts">
import { shallowRef } from 'vue'
import { TreeReorderRoot, TreeReorderItem, TreeReorderDropTarget, SequenceReorderRoot } from '@sectile/vue/reorder'
const nodes = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }] as const
interface Task { readonly id: 'left' | 'a'; readonly parentID: 'left' | 'a' | null; readonly title: string }
const tasks = shallowRef<readonly Task[]>([{ id: 'left', parentID: null, title: 'Left' }, { id: 'a', parentID: 'left', title: 'A' }])
const accept = (value: readonly ('left' | 'right' | 'a')[]): number => value.length
const acceptSequence = (value: readonly ('a' | 'b')[]): number => value.length
</script>
<template>
  <TreeReorderRoot :nodes="nodes" layout="columns" @update:nodes="value => accept(value.map(node => node.id))">
    <template #default="state">
      {{ accept(state.getChildren(null)) }}
      {{ state.canMove('a', { parentID: 'right' }) }}
      <TreeReorderItem v-for="id in state.getChildren(null)" :key="id" :value="id">
        <TreeReorderDropTarget :parent-i-d="id" :label="id">
          <TreeReorderItem v-for="child in state.getChildren(id)" :key="child" :value="child" />
        </TreeReorderDropTarget>
      </TreeReorderItem>
      <!-- @vue-expect-error Queries cannot widen source identities. -->
      {{ state.getChildren('missing') }}
    </template>
  </TreeReorderRoot>
  <TreeReorderRoot v-model:nodes="tasks">
    <template #default="state">{{ state.nodes.map(node => node.title.length) }}</template>
  </TreeReorderRoot>
  <SequenceReorderRoot :items="(['a', 'b'] as const)" @update:items="acceptSequence" />
</template>
