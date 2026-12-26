<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { array, object, string } from 'valibot'
import { ref } from 'vue'

const submitted = defineModel<string>('submitted', { default: '' })

const initialTags = ['프로젝트', '회의']

const tags = ref<readonly string[]>(initialTags)

const { schema, bindings: form } = defineFormHandlers({
  schema: object({ topics: array(string()) }),
  submit({ values }) {
    submitted.value = values.topics.join(', ')
  },
  events: {
    reset() {
      tags.value = initialTags
    },
  },
})
</script>

<template>
  <UIForm v-bind="form" :schema>
    <UIFormField label="문서 주제" name="topics" label-mode="labelledby" v-slot="{ labelID, describedBy }">
      <UITagsInput v-model="tags" :aria-labelledby="labelID" :aria-describedby="describedBy" />
    </UIFormField>
    <UIFormActions>
      <UIButton type="reset" size="sm" variant="outline">초기화</UIButton>
      <UIButton type="submit" size="sm">제출</UIButton>
    </UIFormActions>
  </UIForm>
</template>
