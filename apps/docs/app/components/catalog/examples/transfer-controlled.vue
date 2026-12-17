<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { shallowRef } from 'vue'

const nodes = shallowRef<readonly { id: string; parentID: string | null }[]>([
  { id: 'available', parentID: null },
  { id: 'chosen', parentID: null },
  { id: '이메일', parentID: 'available' },
  { id: '메시지', parentID: 'available' },
  { id: '모바일', parentID: 'chosen' },
])
const proposal = shallowRef<typeof nodes.value>()
const transferHandlers = defineComponentHandlers('Transfer', {
  'update:nodes'(next) {
    proposal.value = next
  },
})

const approveHandlers = defineComponentHandlers('Button', {
  click() {
    if (proposal.value) nodes.value = proposal.value
    proposal.value = undefined
  },
})
</script>

<template>
  <div class="channel-transfer">
    <UITransfer
      controlled
      :nodes="nodes"
      source-id="available"
      target-id="chosen"
      source-label="사용 가능한 채널"
      target-label="선택한 채널"
      v-bind="transferHandlers"
    />
    <UIButton class="channel-transfer__approve" size="sm" :disabled="!proposal" v-bind="approveHandlers">이동 승인</UIButton>
  </div>
</template>

<style scoped>
.channel-transfer {
  display: grid;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.channel-transfer__approve {
  justify-self: start;
}
</style>
