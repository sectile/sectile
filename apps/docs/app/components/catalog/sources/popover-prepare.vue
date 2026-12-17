<script setup lang="ts">
import { useOverlay } from '@sectile/opus'

type Contact = { team: string; manager: string; email: string }

// Connect the request that reads the contact of a service.
const { readContact } = defineProps<{
  readContact: (service: string, context: { signal: AbortSignal }) => Promise<Contact>
}>()

const popover = useOverlay({
  triggerInput: () => 'payments',
  load: (service: string, { signal }) => readContact(service, { signal }),
})
</script>

<template>
  <UIPopover :controller="popover" title="결제 서비스 문의처" trigger-label="문의처 보기">
    <template #body="{ data }">
      <p>{{ data.team }} {{ data.manager }}</p>
      <a :href="`mailto:${data.email}`">{{ data.email }}</a>
    </template>
  </UIPopover>
</template>
