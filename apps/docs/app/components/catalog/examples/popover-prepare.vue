<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example from '../sources/popover-prepare.vue'

const contacts: Readonly<Record<string, { team: string; manager: string; email: string }>> = {
  payments: { team: '결제플랫폼팀', manager: '한지은 매니저', email: 'payments-help@example.com' },
}

// The preview harness stands in for the contact request; its controls can fail it to show the retry.
const harness = createInternalPreviewHarness((service: string) => {
  const contact = contacts[service]
  if (!contact) throw new Error('문의처를 찾을 수 없습니다.')
  return contact
}, { settings: { delayMs: 600 } })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness :empty="false" />
    </template>
    <Example :read-contact="harness.read" />
  </InternalExample>
</template>
