<script setup lang="ts">
import { AccordionRoot } from '@sectile/vue/accordion'
import { ListboxRoot } from '@sectile/vue/listbox'
import { ToggleGroupRoot } from '@sectile/vue/toggle-group'
import { TreeSelectRoot } from '@sectile/vue/tree-select'
import { TreeViewRoot } from '@sectile/vue/tree-view'
import { ref, shallowRef } from 'vue'

const items = ['a', 'b'], nodes = [{ id: 'a', parentID: null }, { id: 'b', parentID: 'a' }] as const
const one = ref<string | null>(null), several = shallowRef<readonly string[]>([])
const node = ref<'a' | 'b' | null>(null), someNodes = shallowRef<readonly ('a' | 'b')[]>([])
const mode = ref<'single' | 'multiple'>('single')
const takeOne = (value: string | null) => value?.trim()
const takeSeveral = (value: readonly string[]) => value.length
</script>

<template>
  <AccordionRoot v-slot="{ value }" v-model="one" :items="items" @update:model-value="takeOne">{{ takeOne(value) }}</AccordionRoot>
  <AccordionRoot v-slot="{ value }" v-model="several" type="multiple" :items="items" @update:model-value="takeSeveral">{{ takeSeveral(value) }}</AccordionRoot>
  <ListboxRoot v-slot="{ value }" v-model="one" :items="items" @update:model-value="takeOne">{{ takeOne(value) }}</ListboxRoot>
  <ListboxRoot v-slot="{ value }" v-model="several" selection-mode="multiple" :items="items" @update:model-value="takeSeveral">{{ takeSeveral(value) }}</ListboxRoot>
  <ToggleGroupRoot v-slot="{ value }" v-model="one" :items="items" @update:model-value="takeOne">{{ takeOne(value) }}</ToggleGroupRoot>
  <ToggleGroupRoot v-slot="{ value }" v-model="several" selection-mode="multiple" :items="items" @update:model-value="takeSeveral">{{ takeSeveral(value) }}</ToggleGroupRoot>
  <TreeViewRoot v-slot="{ value }" v-model="one" :nodes="nodes" @update:model-value="takeOne">{{ takeOne(value) }}</TreeViewRoot>
  <TreeViewRoot v-slot="{ value }" v-model="several" selection-mode="multiple" :nodes="nodes" @update:model-value="takeSeveral">{{ takeSeveral(value) }}</TreeViewRoot>
  <TreeSelectRoot v-slot="{ value }" v-model="node" :nodes="nodes" :selected-label="id => id.trim()" @update:model-value="takeOne">{{ takeOne(value) }}</TreeSelectRoot>
  <TreeSelectRoot v-slot="{ value }" v-model="someNodes" selection-mode="multiple" :nodes="nodes" :selected-label="ids => ids.join()" @update:model-value="takeSeveral">{{ takeSeveral(value) }}</TreeSelectRoot>

  <!-- A mode that only the running application knows takes the value of either one. -->
  <ToggleGroupRoot :selection-mode="mode" :items="items" :model-value="mode === 'single' ? one : several" />

  <!-- @vue-expect-error One choice is not a list. -->
  <AccordionRoot :model-value="['a']" :items="items" />
  <!-- @vue-expect-error One choice is not a list. -->
  <ListboxRoot :model-value="['a']" selection-mode="single" :items="items" />
  <!-- @vue-expect-error One choice is not a list. -->
  <ToggleGroupRoot :model-value="['a']" :items="items" />
  <!-- @vue-expect-error One choice is not a list. -->
  <TreeViewRoot :model-value="['a']" :nodes="nodes" />
  <!-- @vue-expect-error One choice is not a list. -->
  <TreeSelectRoot :model-value="['a']" :nodes="nodes" />
  <!-- @vue-expect-error Several choices are a list. -->
  <ToggleGroupRoot model-value="a" selection-mode="multiple" :items="items" />
  <!-- @vue-expect-error Several choices are a list, which is empty while there is none. -->
  <TreeSelectRoot :model-value="null" selection-mode="multiple" :nodes="nodes" />
</template>
