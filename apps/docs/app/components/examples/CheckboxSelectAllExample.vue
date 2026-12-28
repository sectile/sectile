<script setup lang="ts">
import { type CheckboxValue } from '@sectile/opus'
import { computed, ref } from 'vue'

const build = ref<CheckboxValue>(false)
const typecheck = ref<CheckboxValue>(false)

const all = computed<CheckboxValue>({
  get: () => build.value === typecheck.value ? build.value : 'indeterminate',
  set: (checked) => {
    build.value = checked === true
    typecheck.value = checked === true
  },
})
</script>

<template>
  <div role="group" aria-label="실행할 검사">
    <UICheckbox v-model="all" label="모두 선택" />
    <div class="checkbox-select-all__items">
      <UICheckbox v-model="build" label="빌드" />
      <UICheckbox v-model="typecheck" label="타입 검사" />
    </div>
  </div>
</template>

<style scoped>
.checkbox-select-all__items {
  display: grid;
  justify-items: start;
  margin-inline-start: var(--opus-space-sm);
  padding-inline-start: var(--opus-space-sm);
  border-inline-start: 1px solid var(--opus-color-divider);
}
</style>
