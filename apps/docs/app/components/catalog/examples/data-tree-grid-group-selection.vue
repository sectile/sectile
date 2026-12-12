<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalGroupID, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-group-selection.vue'

const { rooms, resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: internalRegionQuery('min'),
  open: 'region',
  visible: ['roomType', 'nightlyRate'],
  leading: [{ id: 'selected', label: '선택', kind: 'boolean' }],
})

// Each region holds every room of it, not only the rooms on screen.
const membership: Record<string, string[]> = {}
for (const room of rooms) (membership[internalGroupID(['region', room.region])] ??= []).push(room.id)

// The preview harness answers the request for one group's rooms like a server: it can be slow, fail or find nothing.
const harness = createInternalPreviewHarness<string, readonly string[]>(groupID => membership[groupID] ?? [], { settings: { delayMs: 600 }, empty: () => [] })
const readMembers = (groupID: string) => harness.read(groupID)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :resolve :initial-view :query :default-expansion :membership :read-members />
    <template #footer>
      <output aria-live="polite">요청 {{ harness.counts.started }}번, 성공 {{ harness.counts.succeeded }}번, 실패 {{ harness.counts.failed }}번</output>
    </template>
  </InternalExample>
</template>
