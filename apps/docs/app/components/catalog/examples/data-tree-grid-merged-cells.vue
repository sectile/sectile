<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLodgingRooms } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalEmptyView, internalRegionQuery } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-tree-grid-merged-cells.vue'

// Three regions with their first five properties, so the rooms of one property stay in adjacent rows.
const regions = ['경북', '강원', '제주']
const properties = new Map<string, Set<string>>()
const rooms = createInternalLodgingRooms().filter(room => {
  if (!regions.includes(room.region)) return false
  const seen = properties.get(room.region) ?? new Set<string>()
  properties.set(room.region, seen)
  seen.add(room.property)
  return seen.size <= 5
})

// The column definitions are the service's schema: a property name merges down the rooms it owns, and the
// remaining-rooms cell of a sold-out room may use the next column, as the `sold-out` policy of the source says.
const { resolve, initialView, query } = createInternalLodgingTree({
  rooms,
  query: internalRegionQuery('min'),
  open: 'region',
  visible: ['property', 'roomType', 'nightlyRate', 'availableRooms', 'occupancy'],
  overrides: {
    property: { size: 200, rowSpan: { kind: 'equal-adjacent' } },
    availableRooms: { colSpan: { kind: 'policy', policy: 'sold-out' } },
  },
})

// The harness is the stay service: it answers each region you open after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :resolve="harness.read" :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' ? '숙소 이름은 객실 행에 걸쳐 한 번만, 잔여 객실이 없는 객실은 만실로 두 칸에 걸쳐 표시합니다' : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
