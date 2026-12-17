<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const { saveDraft } = defineProps<{ saveDraft: (title: string) => Promise<unknown> }>()

const pending = ref(false)

const failed = ref(false)

const completed = defineModel<number>('completed', { default: 0 })

const draft = ref('다음 주 회의 안건')

const saved = defineModel<string>('saved', { default: '' })

const saveHandlers = defineComponentHandlers('Button', {
  async click() {
    const title = draft.value.trim()
    if (!title || pending.value) return
    pending.value = true
    failed.value = false
    try {
      await saveDraft(title)
      saved.value = title
      completed.value++
    } catch (error) {
      // A cancelled request is not a failure the reader needs to see.
      if (error instanceof DOMException && error.name === 'AbortError') return
      failed.value = true
    } finally {
      pending.value = false
    }
  },
})
</script>

<template>
  <div class="draft-editor">
    <UITextField v-model="draft" label="초안 제목" :readonly="pending" />
    <UIButton :loading="pending" :disabled="!draft.trim()" v-bind="saveHandlers">저장</UIButton>
    <p v-if="failed" role="alert">초안을 저장하지 못했습니다. 다시 저장해 주세요.</p>
  </div>
</template>

<style scoped>
.draft-editor { display: grid; gap: var(--opus-space-sm); }
.draft-editor > button { justify-self: start; }
.draft-editor p { margin: 0; }
</style>
