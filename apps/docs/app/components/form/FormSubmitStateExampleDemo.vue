<script setup lang="ts">
import { defineFormHandlers, useAsyncAction } from '@sectile/opus'

const { save } = defineProps<{ save: (options: { signal: AbortSignal }) => Promise<void> }>()

const saveWork = useAsyncAction((_: void, { signal }) => save({ signal }))

const succeeded = defineModel<boolean>('succeeded', { default: false })

const { bindings: form } = defineFormHandlers({
  async submit() {
    const outcome = await saveWork.run()
    return outcome.status === 'succeeded'
      ? { ok: true }
      : { ok: false, issues: [{ message: '저장하지 못했습니다. 다시 시도해 주세요.' }] }
  },
})
</script>

<template>
  <UIForm v-bind="form" @state-change="state => succeeded = state.submission.status === 'succeeded'">
    <UIFormSubmit v-slot="{ submitting }" size="sm">
      {{ submitting ? "저장 중" : "저장" }}
    </UIFormSubmit>
  </UIForm>
</template>
