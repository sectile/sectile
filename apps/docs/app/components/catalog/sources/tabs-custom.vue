<script setup lang="ts">
import { ref } from 'vue'

const tab = ref('inbox')
const mailboxes = [
  { value: 'inbox', label: '받은편지함' },
  { value: 'starred', label: '별표편지함' },
  { value: 'drafts', label: '임시보관함' },
  { value: 'sent', label: '보낸편지함' },
]
const unread: Record<string, number> = { inbox: 12, drafts: 3 }
</script>

<template>
  <UITabs v-model="tab" :items="mailboxes" label="편지함">
    <template #tab="{ item }">
      {{ item.label }}
      <UIBadge v-if="unread[item.value]" tone="accent">{{ unread[item.value] }}</UIBadge>
    </template>
    <template #panel>
      <!-- Place the selected mailbox's message list here. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
