<script setup lang="ts">
import { CollapseAllIcon, ExpandAllIcon } from '../shared/icons'
import { computed } from 'vue'
import UIButton from '../button/UIButton.vue'
import { useMessages } from '../shared/opus.messages'
import { readProjection, type TabularProjectionController } from './tabular.query'
import { tabularMessages } from './tabular.messages'

const props = withDefaults(defineProps<{
  /** The TreeGrid, or the Table or Grid with detail rows, whose rows the button opens and closes. */
  controller: TabularProjectionController
  /** `groups` opens the group rows of a TreeGrid; `details` opens the detail row of each leaf row. */
  target?: 'groups' | 'details'
}>(), { target: 'groups' })

const messages = useMessages('tabular', tabularMessages)
// The rows that are loaded now: a page or window that is not loaded yet has no rows to open, and opens as it loads.
const facts = computed(() => readProjection(props.controller))
const rows = computed(() => props.target === 'groups' ? facts.value.groups : facts.value.leaves)
const open = computed(() => props.target === 'groups' ? facts.value.expansion : facts.value.detailExpansion)
// A Set keeps the check linear in the rows and the open ids, which a long list would make quadratic.
const openSet = computed(() => new Set(open.value))
const allOpen = computed(() => rows.value.length > 0 && rows.value.every(id => openSet.value.has(id)))
const nothing = computed(() => rows.value.length === 0 && open.value.length === 0)

function toggle() {
  const dispatch = (props.controller as { dispatch(event: object): unknown }).dispatch
  const next = allOpen.value ? [] : [...new Set([...open.value, ...rows.value])]
  dispatch.call(props.controller, props.target === 'groups'
    ? { type: 'set-expansion', expansion: next }
    : { type: 'set-detail-expansion', detailExpansion: next })
}
</script>

<template>
  <UIButton size="sm" variant="outline" class="opus-tabular-expand-all" :disabled="nothing" :data-state="allOpen ? 'open' : 'closed'"
    @click="toggle"
  >
    <template #leading>
      <CollapseAllIcon v-if="allOpen" />
      <ExpandAllIcon v-else />
    </template>
    {{ allOpen ? messages.collapseAll : messages.expandAll }}
  </UIButton>
</template>
