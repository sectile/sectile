<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const submitted = defineModel<string>('submitted', { default: '' })

const initialTags = ['프로젝트', '회의']

const tags = ref<readonly string[]>(initialTags)

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    const { topics } = values
    submitted.value = Array.isArray(topics) ? topics.join(', ') : String(topics ?? '')
  },
  events: {
    reset() {
      tags.value = initialTags
    },
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <UIFormField label="문서 주제" name="topics" label-mode="labelledby" v-slot="{ labelID, describedBy }">
      <UITagsInput v-model="tags" :aria-labelledby="labelID" :aria-describedby="describedBy" />
    </UIFormField>
    <UIFormActions>
      <UIButton type="reset" size="sm" variant="outline">초기화</UIButton>
      <UIButton type="submit" size="sm">제출</UIButton>
    </UIFormActions>
  </UIForm>
</template>
