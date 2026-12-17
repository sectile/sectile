<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers } from '@sectile/opus'
import { ref } from 'vue'

const agenda = ref([{ id: 1, value: '1분기 마케팅 예산 검토' }])

const submittedAgenda = defineModel<string[]>('submittedAgenda', { default: () => [] })

let nextId = 2

const addAgendaHandlers = defineComponentHandlers('Button', {
  click() {
    agenda.value.push({ id: nextId++, value: '' })
  },
})

function removeAgenda(id: number) {
  agenda.value = agenda.value.filter((item) => item.id !== id)
}

const { bindings: form } = defineFormHandlers({
  submit({ values }) {
    submittedAgenda.value = Array.isArray(values.agenda) ? values.agenda.map(String) : []
  },
})
</script>

<template>
  <UIForm v-bind="form">
    <div v-for="(item, index) in agenda" :key="item.id" class="dynamic-fields__row">
      <UIFormField :label="`안건 ${index + 1}`" :name="['agenda', index]" required>
        <UITextField v-model="item.value" />
      </UIFormField>
      <UIButton
        type="button"
        variant="outline"
        :label="`안건 ${index + 1} 삭제`"
        :disabled="agenda.length === 1"
        @click="removeAgenda(item.id)"
      >
        삭제
      </UIButton>
    </div>
    <UIFormActions>
      <UIButton type="button" size="sm" variant="outline" v-bind="addAgendaHandlers">안건 추가</UIButton>
      <UIButton type="submit" size="sm">회의 안건 등록</UIButton>
    </UIFormActions>
  </UIForm>
</template>

<style scoped>
.dynamic-fields__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: var(--opus-space-sm);
}
</style>
