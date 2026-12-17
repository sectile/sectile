<script setup lang="ts">
import { computed, ref, useId } from 'vue'

const hintId = useId()
const code = ref('ops-24')
const hasCodeError = computed(
  () => code.value !== '' && !/^[A-Z]{2,5}-\d{3}$/.test(code.value),
)
</script>

<template>
  <div class="project-code">
    <UITextField v-model="code" label="프로젝트 코드" :aria-invalid="hasCodeError" :aria-describedby="hintId" />
    <small :id="hintId">
      {{ hasCodeError ? "영문 대문자 2~5자, 하이픈, 숫자 3자리로 입력하세요. 예: OPS-204" : "예: OPS-204" }}
    </small>
  </div>
</template>

<style scoped>
.project-code {
  display: grid;
  gap: var(--opus-space-sm);
}
</style>
