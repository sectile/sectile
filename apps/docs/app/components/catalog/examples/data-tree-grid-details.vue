<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { createInternalLodgingTree, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-details.vue'

const { rooms, resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: internalRegionQuery('min', 'property'),
  open: 'property',
  visible: ['roomType', 'nightlyRate', 'availableRooms'],
})

// The second room of the first property starts with its detail row open.
const first = rooms[0]!
const second = rooms.find(room => room.property === first.property && room.id !== first.id)!

const example = useTemplateRef('example')
const asked = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularExpandAll v-if="example?.tree" :controller="example.tree" target="details" />
    </template>
    <Example ref="example" :resolve :initial-view :query :default-expansion :default-details="[second.id]" @reserve="id => { asked = rooms.find(room => room.id === id)?.roomType ?? '' }" />
    <template #footer>
      <output aria-live="polite">{{ asked ? `${asked} 예약 문의를 접수했습니다` : '객실의 상세 행에서 예약 문의를 눌러 보세요' }}</output>
    </template>
  </InternalExample>
</template>
