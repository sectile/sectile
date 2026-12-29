<script setup lang="ts">
import { computed } from 'vue'
import Example, { drafts } from './sources/confirm-provider.vue'

const removedIDs = defineModel<readonly string[]>('removedIds', { default: () => [] })

const rows = computed(() => drafts.filter(draft => !removedIDs.value.includes(draft.id)))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:removed-ids="removedIDs" />
    <template #footer><output>남은 임시 저장 글 {{ rows.length }}개</output></template>
  </InternalExample>
</template>
