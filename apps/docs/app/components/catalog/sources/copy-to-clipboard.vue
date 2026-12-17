<script lang="ts">
type ExampleResult = { status: 'idle' | 'pending' | 'copied' | 'failed'; copied: boolean }
</script>

<script setup lang="ts">
import { defineComponent, watch } from 'vue'
import { CopiedIcon, CopyIcon } from '@sectile/opus'

const result = defineModel<ExampleResult>('result')

const orderNumber = 'ORD-2026-0148'

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.status, props.copied] as const,
      ([status, copied]) => { result.value = { status, copied } },
      { immediate: true },
    )
    return () => null
  },
  { props: ['status','copied'] },
)
</script>

<template>
  <UICopyToClipboard :value="orderNumber" v-slot="{ action, copied, status }">
      <div class="example-actions">
          <code>{{ orderNumber }}</code>
          <UIIconButton label="주문번호 복사" :icon="copied ? CopiedIcon : CopyIcon" variant="ghost" :action="action" />
        </div>
        <ReportResult :status="status" :copied="copied" />
    </UICopyToClipboard>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--opus-space-sm);
}
</style>
