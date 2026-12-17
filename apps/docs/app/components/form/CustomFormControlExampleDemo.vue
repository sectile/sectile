<script setup lang="ts">
import { defineFormHandlers, defineStyleRecipe } from '@sectile/opus'
import { ref } from 'vue'

const initial = 'OPS-2026'

const reference = ref(initial)

const { readonly = false, disabled = false } = defineProps<{ readonly?: boolean, disabled?: boolean }>()

const message = defineModel<string>('message', { default: '' })

const referenceInput = defineStyleRecipe({
  slots: { root: { role: 'field', slot: 'root' } },
  variants: { layout: { input: { root: { layout: 'input' } } } },
  defaults: { layout: 'input' },
})().root

function updateReference(event: Event) {
  if (event instanceof InputEvent && event.isComposing) return
  if (event.currentTarget instanceof HTMLInputElement) reference.value = event.currentTarget.value
}

function resetReference() {
  reference.value = initial
}

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    message.value = typeof values.reference === 'string' ? `참조 번호 ${values.reference} 제출 완료` : '제출된 참조 번호 없음'
  },
  events: {
    reset() {
      message.value = ''
    },
  },
})
</script>

<template>
  <div>
    <UIForm v-bind="form">
      <UIFormField name="reference" label="정산 참조 번호" description="예시 OPS-2026" required :readonly="readonly" :disabled="disabled">
        <UIFormControl :get-value="() => reference" :reset="resetReference">
          <UIPrimitive as="input" v-bind="referenceInput" :value="reference" placeholder="OPS-2026"
            @input="updateReference" @compositionend="updateReference" />
        </UIFormControl>
      </UIFormField>
      <UIFormActions>
        <UIFormReset size="sm">초기화</UIFormReset>
        <UIFormSubmit size="sm">참조 번호 제출</UIFormSubmit>
      </UIFormActions>
    </UIForm>
  </div>
</template>
