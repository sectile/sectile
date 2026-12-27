<script setup lang="ts">
import { Accordion } from '@sectile/opus/disclosure'
import { TreeSelect, TreeView } from '@sectile/opus/hierarchical'
import { Tabs } from '@sectile/opus/navigation'
import { Listbox, RadioGroup, ToggleGroup } from '@sectile/opus/selection'
import { ref, shallowRef } from 'vue'

const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
const nodes = [{ id: 'a', parentID: null, owner: 'Kim' }, { id: 'b', parentID: 'a', owner: 'Lee' }]
const one = ref<string | null>(null), several = shallowRef<readonly string[]>([])
const mode = ref<'single' | 'multiple'>('single')
const takeOne = (value: string | null) => value?.trim()
const takeSeveral = (value: readonly string[]) => value.length
</script>

<template>
  <Accordion v-model="one" :items="options" @update:model-value="takeOne" />
  <Accordion v-model="several" type="multiple" :items="options" @update:model-value="takeSeveral" />
  <Listbox v-model="one" :options="options" label="Letters" @update:model-value="takeOne" />
  <Listbox v-model="several" selection-mode="multiple" :options="options" label="Letters" @update:model-value="takeSeveral" />
  <ToggleGroup v-model="one" :options="options" label="Letters" @update:model-value="takeOne" />
  <ToggleGroup v-model="several" selection-mode="multiple" :options="options" label="Letters" @update:model-value="takeSeveral" />
  <TreeView v-model="one" :nodes="nodes" label="Letters" @update:model-value="takeOne">
    <template #item="{ node, selected }">{{ node.owner.trim() }} {{ selected }}</template>
  </TreeView>
  <TreeView v-model="several" selection-mode="multiple" :nodes="nodes" label="Letters" @update:model-value="takeSeveral">
    <template #item="{ node, selected }">{{ node.owner.trim() }} {{ selected }}</template>
  </TreeView>
  <TreeSelect v-model="one" :nodes="nodes" label="Letter" :selected-label="id => id.trim()" @update:model-value="takeOne" />
  <TreeSelect v-model="several" selection-mode="multiple" :nodes="nodes" label="Letters" :selected-label="ids => ids.join()" @update:model-value="takeSeveral" />
  <RadioGroup v-model="one" :options="options" label="Letters" @update:model-value="takeOne" />
  <Tabs v-model="one" :items="options" label="Letters" @update:model-value="takeOne" />
  <ToggleGroup :selection-mode="mode" :options="options" label="Letters" :model-value="mode === 'single' ? one : several" />

  <!-- @vue-expect-error One choice is not a list. -->
  <Accordion :model-value="['a']" :items="options" />
  <!-- @vue-expect-error One choice is not a list. -->
  <Listbox :model-value="['a']" :options="options" label="Letters" />
  <!-- @vue-expect-error One choice is not a list. -->
  <ToggleGroup :model-value="['a']" :options="options" label="Letters" />
  <!-- @vue-expect-error One choice is not a list. -->
  <TreeView :model-value="['a']" :nodes="nodes" label="Letters" />
  <!-- @vue-expect-error One choice is not a list. -->
  <TreeSelect :model-value="['a']" :nodes="nodes" label="Letter" />
  <!-- @vue-expect-error Several choices are a list. -->
  <TreeSelect model-value="a" selection-mode="multiple" :nodes="nodes" label="Letters" />
</template>
