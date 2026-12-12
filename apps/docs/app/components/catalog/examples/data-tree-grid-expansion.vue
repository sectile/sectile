<script setup lang="ts">
import { ref } from 'vue'
import { internalLodgingTypes } from '~/data/internal-subject-lodging'
import { createInternalLodgingTree, internalGroupID, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-expansion.vue'

const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: internalRegionQuery('min', 'propertyType', 'property'),
  open: 'region',
  visible: ['roomType', 'nightlyRate', 'availableRooms'],
})
const expansion = ref<readonly string[]>(defaultExpansion)
const allTypes = internalLodgingTypes.map(type => internalGroupID(['propertyType', type]))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="expansion = allTypes">유형 모두 펼치기</UIButton>
      <UIButton size="sm" variant="outline" @click="expansion = []">모두 접기</UIButton>
    </template>
    <Example v-model:expansion="expansion" :resolve :initial-view :query />
    <template #footer>
      <output>펼친 그룹 {{ expansion.length }}개</output>
    </template>
  </InternalExample>
</template>
