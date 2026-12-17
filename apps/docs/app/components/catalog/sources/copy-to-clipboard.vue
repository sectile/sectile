<script setup lang="ts">
import { CopiedIcon, CopyIcon } from '@sectile/opus'
import type { CopyToClipboardStatusChange } from '@sectile/opus'

const status = defineModel<CopyToClipboardStatusChange['current']>('status', { default: 'idle' })

const orderNumber = 'ORD-2026-0148'
</script>

<template>
  <UICopyToClipboard :value="orderNumber" v-slot="{ action, copied }" @status-change="change => status = change.current">
    <div class="order-number">
      <code>{{ orderNumber }}</code>
      <UIIconButton label="주문번호 복사" :icon="copied ? CopiedIcon : CopyIcon" variant="ghost" :action="action" />
    </div>
  </UICopyToClipboard>
</template>

<style scoped>
.order-number {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
