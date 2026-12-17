<script setup lang="ts">
import { defineFormHandlers, useOverlay } from '@sectile/opus'
import { useId } from 'vue'

// Connect the request that stores the notice; it resolves with the saved message.
const { save } = defineProps<{
  save: (message: string, context: { signal: AbortSignal }) => Promise<string>
}>()

const saved = defineModel<string>('saved', { default: '12월 5일에 지급 예정액을 확인해 주세요.' })

const formId = useId()

// Each opening passes the saved message to the body as its data.
const dialog = useOverlay({ triggerInput: () => saved.value })

const { bindings: form } = defineFormHandlers({
  async submit({ values }) {
    const message = String(values['message'] ?? '').trim()
    if (!message || dialog.pending.value) return
    const outcome = await dialog.closeAfter(save, message)
    if (outcome.status === 'accepted') saved.value = outcome.data
  },
})
</script>

<template>
  <UIDialog :controller="dialog" trigger-label="알림 문구 편집" title="지급 예정 알림 편집"
    description="정산팀에 매월 지급 전에 표시할 안내 문구입니다.">
    <template #body="{ data }">
      <UIForm v-bind="form" :id="formId">
        <UITextField name="message" label="안내 문구" :default-value="data" :readonly="dialog.pending.value" required
          multiline :rows="3" maxlength="120" />
      </UIForm>
    </template>
    <template #actions>
      <UIButton type="submit" :form="formId" label="알림 문구 저장" :loading="dialog.pending.value">저장</UIButton>
    </template>
  </UIDialog>
</template>
