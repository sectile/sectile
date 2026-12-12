<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLodgingRooms } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-edit.vue'

// The records are a copy the preview edits, as a service would, so a saved name shows in the next read.
const rooms = createInternalLodgingRooms().map(room => ({ ...room }))
const { resolve, publish, initialView, query, defaultExpansion } = createInternalLodgingTree({
  rooms,
  query: internalRegionQuery('min', 'region', 'property'),
  open: 'property',
  visible: ['property', 'roomType', 'nightlyRate'],
  overrides: { roomType: { capabilities: ['edit'] } },
})

const saved = ref('')

// The preview harness answers the save like a server: it can be slow or refuse.
const harness = createInternalPreviewHarness<{ roomID: string; name: string }, void>(({ roomID, name }) => {
  const room = rooms.find(candidate => candidate.id === roomID)
  if (room) (room as { roomType: string }).roomType = name
  publish()
},{ settings: { delayMs: 600 }, empty: () => undefined })
const commit = (roomID: string, name: string) => harness.read({ roomID, name })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:saved="saved" :resolve :initial-view :query :default-expansion :commit />
    <template #footer>
      <output aria-live="polite">{{ saved ? `저장한 객실 이름 ${saved}` : '' }}</output>
    </template>
  </InternalExample>
</template>
