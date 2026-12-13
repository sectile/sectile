<script setup lang="ts">
import { defineFormHandlers } from '@sectile/opus'
import { ref, useId } from 'vue'

const formId = useId()

const initialName = '민지'

const name = ref(initialName)

const submitted = defineModel<string | null>('submitted', { default: null })

const { bindings: form } = defineFormHandlers({
  submit() {
    submitted.value = name.value
  },
  events: {
    reset() {
      name.value = initialName
      submitted.value = null
    },
  },
})
</script>

<template>
  <div class="profile-editor">
    <UIForm v-bind="form" :id="formId">
      <UIFormField label="표시 이름">
        <UITextField v-model="name" />
      </UIFormField>
    </UIForm>
    <div class="profile-actions">
      <UIButton type="reset" :form="formId" variant="outline">초기화</UIButton>
      <UIButton type="submit" :form="formId">저장</UIButton>
    </div>
  </div>
</template>

<style scoped>
.profile-editor { display: grid; gap: var(--opus-space-sm); inline-size: min(100%, 22rem); }
.profile-actions { display: flex; flex-wrap: wrap; gap: var(--opus-space-sm); }
</style>
