<script setup lang="ts">
import { defineFormHandlers, useOverlay, type AsyncWork } from '@sectile/opus'
import { computed, ref, useId } from 'vue'

const saved = defineModel<string>('saved', { default: '12월 5일에 지급 예정액을 확인해 주세요.' })

const draft = ref(saved.value)

const formId = useId()

const dialog = useOverlay({
  triggerInput: () => saved.value,
  load(message: string) {
    draft.value = message
  },
})

const saving = computed(() => dialog.pending.value)

const canSave = computed(() => Boolean(draft.value.trim()) && draft.value.trim() !== saved.value)

const save: AsyncWork<string, string> = async (message, { signal }) => {
  // 예제에서는 저장 요청을 흉내 냅니다.
  await new Promise<void>(resolve => setTimeout(resolve, 900))
  signal.throwIfAborted()
  return message
}

const { bindings: form } = defineFormHandlers({
  async submit() {
    if (saving.value || !canSave.value) return
    const outcome = await dialog.closeAfter(save, draft.value.trim())
    if (outcome.status === 'accepted') saved.value = outcome.data
  },
})
</script>

<template>
  <UIDialog :controller="dialog" trigger-label="알림 문구 편집" title="지급 예정 알림 편집"
    description="정산팀에 매월 지급 전에 표시할 안내 문구입니다.">
    <template #body>
      <UIForm v-bind="form" :id="formId">
        <UITextField v-model="draft" name="message" label="안내 문구" :readonly="saving" multiline :rows="3" maxlength="120" />
      </UIForm>
    </template>
    <template #actions>
      <UIButton type="submit" :form="formId" label="알림 문구 저장" :disabled="!saving && !canSave"
        :loading="saving">저장</UIButton>
    </template>
  </UIDialog>
</template>
